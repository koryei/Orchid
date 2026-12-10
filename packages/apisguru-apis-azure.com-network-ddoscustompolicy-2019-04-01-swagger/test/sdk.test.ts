import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  POLICY_PATH,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const params = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  ddosCustomPolicyName: "test-ddos-custom-policy",
};

const policy = {
  id: `/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/ddosCustomPolicies/test-ddos-custom-policy`,
  location: "westus",
  name: "test-ddos-custom-policy",
  properties: { provisioningState: "Succeeded" },
  type: "Microsoft.Network/ddosCustomPolicies",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `DELETE ${POLICY_PATH}`,
      `GET ${POLICY_PATH}`,
      `PATCH ${POLICY_PATH}`,
      `PUT ${POLICY_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("expands and encodes path parameters", () => {
    const client = new OrchidClient();
    expect(client.buildPolicyPath({ ...params, resourceGroupName: "rg 1" })).toBe(
      `/subscriptions/subid/resourceGroups/rg%201/providers/Microsoft.Network/ddosCustomPolicies/test-ddos-custom-policy`
    );
  });

  test("rejects path traversal segments", () => {
    const client = new OrchidClient();
    expect(() => client.buildPolicyPath({ ...params, resourceGroupName: ".." })).toThrow("Invalid path parameter");
    expect(() => client.buildPolicyPath({ ...params, ddosCustomPolicyName: "a/b" })).toThrow(
      "Invalid path parameter"
    );
  });
});

describe("OrchidClient", () => {
  test("getCustomPolicy sends GET with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(policy));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.getCustomPolicy(params);
    expect(result).toEqual(policy);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/ddosCustomPolicies/test-ddos-custom-policy`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createOrUpdateCustomPolicy sends PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(policy, 201));
    const client = createClient({ fetch, apiVersion: "2019-04-01" });
    const result = await client.createOrUpdateCustomPolicy({ ...params, body: policy });
    expect(result).toEqual(policy);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(policy);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-04-01");
  });

  test("updateCustomPolicyTags sends PATCH with the tags object", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...policy, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.updateCustomPolicyTags({ ...params, body: { tags: { tag1: "value1" } } });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("deleteCustomPolicy tolerates an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteCustomPolicy(params)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls).toHaveLength(1);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(policy)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCustomPolicy(params)).resolves.toEqual(policy);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getCustomPolicy(params).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getCustomPolicy(params)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getCustomPolicy(params)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getCustomPolicy(params, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json(policy));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "bad\r\nvalue" }, maxRetries: 0 });
    await expect(client.getCustomPolicy(params)).rejects.toThrow("Invalid CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `DELETE ${POLICY_PATH}`,
      `GET ${POLICY_PATH}`,
      `PATCH ${POLICY_PATH}`,
      `PUT ${POLICY_PATH}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(policy));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "ddos_custom_policies_get");
    if (!tool) {
      throw new Error("get tool missing");
    }
    const result = await tool.handler(params);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(policy);
  });

  test("put handler forwards the body and validates required fields", async () => {
    const { fetch, calls } = mockFetch(() => json(policy));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("ddos_custom_policies_create_or_update", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    const result = await server.callTool("ddos_custom_policies_create_or_update", { ...params, body: policy });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
  });

  test("patch handler and delete handler round-trip through the server", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json({ ...policy, tags: { a: "b" } })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const patched = await server.callTool("ddos_custom_policies_update_tags", { ...params, body: { tags: { a: "b" } } });
    expect(patched.isError).toBeUndefined();
    const deleted = await server.callTool("ddos_custom_policies_delete", params);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("204: no content");
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("HTTP failures and unknown tools return error results", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "AuthorizationFailed" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("ddos_custom_policies_get", params);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
