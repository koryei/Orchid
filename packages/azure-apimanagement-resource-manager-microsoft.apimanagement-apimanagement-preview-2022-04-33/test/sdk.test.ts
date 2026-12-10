import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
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

const scope = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies",
      "HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies/{policyId}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies/{policyId}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies/{policyId}",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies/{policyId}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("policyListByService builds the Azure path with api-version and OData params", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "policy" }], count: 1 }));
    const client = new OrchidClient({ fetch, token: "tok" });
    const result = await client.policyListByService({ ...scope, top: 10, filter: "name eq 'policy'" });
    expect(result.count).toBe(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/policies"
    );
    expect(url.searchParams.get("api-version")).toBe("2022-04-01-preview");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$filter")).toBe("name eq 'policy'");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("policyGet returns the policy contract and forwards the export format", async () => {
    const policy = { name: "policy", properties: { value: "<policies/>", format: "xml" } };
    const { fetch, calls } = mockFetch(() => json(policy, 200, { ETag: "\"abc\"" }));
    const client = createClient({ fetch });
    const result = await client.policyGet({ ...scope, policyId: "policy", format: "rawxml" });
    expect(result).toEqual(policy);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/policies/policy")).toBe(true);
    expect(url.searchParams.get("format")).toBe("rawxml");
  });

  test("policyGetEntityTag exposes the ETag header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "\"v1\"" } }));
    const client = new OrchidClient({ fetch });
    const response = await client.policyGetEntityTag({ ...scope, policyId: "policy" });
    expect(response.etag).toBe("\"v1\"");
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("policyCreateOrUpdate sends JSON body with If-Match precondition", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "policy" }, 201));
    const client = new OrchidClient({ fetch });
    const body = { properties: { value: "<policies/>", format: "xml" } };
    await client.policyCreateOrUpdate({ ...scope, policyId: "policy", body, ifMatch: "\"e1\"" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe("\"e1\"");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("policyDelete defaults If-Match to wildcard and resolves true", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.policyDelete({ ...scope, policyId: "policy" })).resolves.toBe(true);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.policyListByService(scope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with status and body when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.policyListByService(scope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors and rejects malformed JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.policyListByService(scope)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const second = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(second.policyGet({ ...scope, policyId: "policy" })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, CRLF injection and cross-origin base URLs", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/policies")).toThrow("Unsupported protocol");

    const noSubscription = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(noSubscription.policyGet({ ...scope, subscriptionId: "", policyId: "policy" })).rejects.toThrow(
      "Missing required path parameter: subscriptionId"
    );
    await expect(noSubscription.policyGet({ ...scope, policyId: "policy\r\nX-Injected: 1" })).rejects.toThrow(
      "Invalid CRLF sequence in path parameter: policyId"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.policyListByService(scope, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("policy_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "policy" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policy_list_by_service");
    if (!tool) {
      throw new Error("policy_list_by_service tool missing");
    }
    const result = await tool.handler(scope);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [{ name: "policy" }] });
  });

  test("policy_create_or_update validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("policy_create_or_update", { ...scope, policyId: "policy" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("policy_create_or_update", {
      ...scope,
      policyId: "policy",
      body: { properties: { value: "<policies/>" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("policy_delete handler reports success and unknown tools return an error result", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("policy_delete", { ...scope, policyId: "policy" });
    expect(deleted.isError).toBeUndefined();
    expect(JSON.parse(deleted.content[0]?.text ?? "{}")).toEqual({ deleted: true, policyId: "policy" });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
