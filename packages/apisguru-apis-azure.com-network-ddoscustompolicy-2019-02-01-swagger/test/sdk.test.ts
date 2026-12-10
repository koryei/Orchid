import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

const TEMPLATE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosCustomPolicies/{ddosCustomPolicyName}";

const POLICY_PATH =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/ddosCustomPolicies/test-ddos-custom-policy";

const baseParams = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  ddosCustomPolicyName: "test-ddos-custom-policy",
};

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
      body: typeof init?.body === "string" ? init.body : null,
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

const samplePolicy = {
  id: POLICY_PATH,
  location: "westus",
  name: "test-ddos-custom-policy",
  type: "Microsoft.Network/ddosCustomPolicies",
  properties: { provisioningState: "Succeeded", resourceGuid: "00000000-0000-0000-0000-000000000000" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `DELETE ${TEMPLATE_PATH}`,
      `GET ${TEMPLATE_PATH}`,
      `PATCH ${TEMPLATE_PATH}`,
      `PUT ${TEMPLATE_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getDdosCustomPolicy issues GET with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePolicy));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const policy = await client.getDdosCustomPolicy(baseParams);
    expect(policy.name).toBe("test-ddos-custom-policy");
    expect(policy.properties?.provisioningState).toBe("Succeeded");
    expect(calls).toHaveLength(1);
    const sent = new URL(calls[0]?.url ?? "");
    expect(sent.origin).toBe("https://management.azure.com");
    expect(sent.pathname).toBe(POLICY_PATH);
    expect(sent.searchParams.get("api-version")).toBe("2019-02-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("URL-encodes path parameters and honours an apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePolicy));
    const client = new OrchidClient({ fetch });
    await client.getDdosCustomPolicy({
      subscriptionId: "sub id",
      resourceGroupName: "rg/1",
      ddosCustomPolicyName: "policy name",
      apiVersion: "2020-01-01",
    });
    const sent = new URL(calls[0]?.url ?? "");
    expect(sent.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%2F1/providers/Microsoft.Network/ddosCustomPolicies/policy%20name"
    );
    expect(sent.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("createOrUpdate sends the PUT body as JSON", async () => {
    const payload = {
      tags: { env: "test" },
      properties: { protocolCustomSettings: [{ protocol: "Tcp" as const }] },
    };
    const { fetch, calls } = mockFetch(() => json({ ...samplePolicy, ...payload }, 201));
    const client = createClient({ fetch });
    const result = await client.createOrUpdate(baseParams, payload);
    expect(result.properties?.protocolCustomSettings?.[0]?.protocol).toBe("Tcp");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("updateTags sends a PATCH with the tags object", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...samplePolicy, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const updated = await client.updateTags(baseParams, { tags: { tag1: "value1" } });
    expect(updated.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("deleteDdosCustomPolicy resolves with the response status", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteDdosCustomPolicy(baseParams);
    expect(result).toEqual({ status: 204, ok: true });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeNull();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(samplePolicy)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const policy = await client.getDdosCustomPolicy(baseParams);
    expect(policy.location).toBe("westus");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: { code: "Unavailable", message: "down" } }, 503)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getDdosCustomPolicy(baseParams).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable", message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getDdosCustomPolicy(baseParams)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getDdosCustomPolicy(baseParams)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getDdosCustomPolicy(baseParams, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const injecting = new OrchidClient({ headers: { "X-Test": "a\r\nb" } });
    await expect(injecting.getDdosCustomPolicy(baseParams)).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `DELETE ${TEMPLATE_PATH}`,
      `GET ${TEMPLATE_PATH}`,
      `PATCH ${TEMPLATE_PATH}`,
      `PUT ${TEMPLATE_PATH}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get tool handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(samplePolicy));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "ddos_custom_policies_get");
    if (!tool) {
      throw new Error("ddos_custom_policies_get tool missing");
    }
    const result = await tool.handler(baseParams);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(samplePolicy);
  });

  test("create_or_update handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad request" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("ddos_custom_policies_create_or_update", {
      ...baseParams,
      policy: { unknownField: true },
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("ddos_custom_policies_create_or_update", {
      ...baseParams,
      policy: { location: "westus" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("update_tags and delete handlers run through the server", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(samplePolicy)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const patched = await server.callTool("ddos_custom_policies_update_tags", {
      ...baseParams,
      tags: { tag2: "value2" },
    });
    expect(patched.isError).toBeUndefined();
    const deleted = await server.callTool("ddos_custom_policies_delete", baseParams);
    expect(deleted.isError).toBeUndefined();
    expect(JSON.parse(deleted.content[0]?.text ?? "{}")).toEqual({ status: 200, ok: true });
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
