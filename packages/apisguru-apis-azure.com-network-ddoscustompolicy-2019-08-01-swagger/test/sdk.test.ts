import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type DdosCustomPolicy,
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

const POLICY_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.Network/ddosCustomPolicies/{ddosCustomPolicyName}";

const POLICY_PATH =
  "/subscriptions/sub/resourceGroups/rg1" +
  "/providers/Microsoft.Network/ddosCustomPolicies/test-ddos-custom-policy";

const POLICY: DdosCustomPolicy = {
  etag: 'W/"etag"',
  id: POLICY_PATH,
  location: "westus",
  name: "test-ddos-custom-policy",
  properties: {
    protocolCustomSettings: [{ protocol: "Tcp", triggerRateOverride: "20000" }],
    provisioningState: "Succeeded",
    publicIPAddresses: [
      { id: "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/publicIPAddresses/test-ip" },
    ],
    resourceGuid: "00000000-0000-0000-0000-000000000000",
  },
  tags: { tag1: "value1" },
  type: "Microsoft.Network/ddosCustomPolicies",
};

const PATH_PARAMS = {
  subscriptionId: "sub",
  resourceGroupName: "rg1",
  ddosCustomPolicyName: "test-ddos-custom-policy",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `DELETE ${POLICY_TEMPLATE}`,
      `GET ${POLICY_TEMPLATE}`,
      `PATCH ${POLICY_TEMPLATE}`,
      `PUT ${POLICY_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).toEqual([
      "DdosCustomPolicies_Delete",
      "DdosCustomPolicies_Get",
      "DdosCustomPolicies_UpdateTags",
      "DdosCustomPolicies_CreateOrUpdate",
    ]);
  });
});

describe("OrchidClient", () => {
  test("ddosCustomPoliciesGet hits the policy path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const client = new OrchidClient({ fetch });
    const result = await client.ddosCustomPoliciesGet(PATH_PARAMS);
    expect(result).toEqual(POLICY);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(POLICY_PATH);
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are URL-encoded", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const client = createClient({ fetch });
    await client.ddosCustomPoliciesGet({
      subscriptionId: "sub id",
      resourceGroupName: "rg/1",
      ddosCustomPolicyName: "a b",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%2F1/providers/Microsoft.Network/ddosCustomPolicies/a%20b"
    );
  });

  test("ddosCustomPoliciesCreateOrUpdate issues PUT with a JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY, 201));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.ddosCustomPoliciesCreateOrUpdate({
      ...PATH_PARAMS,
      body: { location: "westus", properties: { protocolCustomSettings: [{ protocol: "Tcp" }] } },
    });
    expect(result).toEqual(POLICY);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      properties: { protocolCustomSettings: [{ protocol: "Tcp" }] },
    });
  });

  test("ddosCustomPoliciesUpdateTags issues PATCH with the tags payload", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const client = new OrchidClient({ fetch });
    const result = await client.ddosCustomPoliciesUpdateTags({
      ...PATH_PARAMS,
      body: { tags: { tag1: "value1", tag2: "value2" } },
    });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1", tag2: "value2" } });
  });

  test("ddosCustomPoliciesDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.ddosCustomPoliciesDelete(PATH_PARAMS);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(POLICY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.ddosCustomPoliciesGet(PATH_PARAMS)).resolves.toEqual(POLICY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "503", message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.ddosCustomPoliciesGet(PATH_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503", message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "404" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.ddosCustomPoliciesGet(PATH_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.ddosCustomPoliciesGet(PATH_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/sub")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient();
    expect(() => httpClient.ddosCustomPoliciesGet({ ...PATH_PARAMS, subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.ddosCustomPoliciesGet(PATH_PARAMS, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(4);
    expect(keys).toContain(`GET ${POLICY_TEMPLATE}`);
    expect(keys).toContain(`PUT ${POLICY_TEMPLATE}`);
    expect(keys).toContain(`PATCH ${POLICY_TEMPLATE}`);
    expect(keys).toContain(`DELETE ${POLICY_TEMPLATE}`);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("ddos_custom_policies_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(POLICY));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "ddos_custom_policies_get");
    if (!tool) {
      throw new Error("ddos_custom_policies_get tool missing");
    }
    const result = await tool.handler(PATH_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(POLICY));
  });

  test("ddos_custom_policies_update_tags validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "401" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("ddos_custom_policies_update_tags", {
      subscriptionId: "sub",
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("ddos_custom_policies_update_tags", {
      ...PATH_PARAMS,
      body: { tags: { a: "b" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("ddos_custom_policies_create_or_update sends the mapped body", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("ddos_custom_policies_create_or_update", {
      ...PATH_PARAMS,
      body: {
        location: "westus",
        tags: { tag1: "value1" },
        properties: { protocolCustomSettings: [{ protocol: "Udp", triggerRateOverride: "10" }] },
      },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      tags: { tag1: "value1" },
      properties: { protocolCustomSettings: [{ protocol: "Udp", triggerRateOverride: "10" }] },
    });
    expect(server.listTools()).toHaveLength(4);
  });

  test("ddos_custom_policies_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "ddos_custom_policies_delete");
    if (!tool) {
      throw new Error("ddos_custom_policies_delete tool missing");
    }
    const result = await tool.handler(PATH_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});
