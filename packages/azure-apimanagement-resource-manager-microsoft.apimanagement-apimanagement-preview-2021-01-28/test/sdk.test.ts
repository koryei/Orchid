import { afterEach, describe, expect, test } from "bun:test";

import {
  ApiManagementClient,
  ApiManagementError,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import { MCP_TOOLS, createMcpServer } from "../src/mcp.js";

interface Recorded {
  method: string;
  url: URL;
  headers: Headers;
  body: string | null;
}

const realFetch = globalThis.fetch;
const calls: Recorded[] = [];

function mockFetch(handler: (call: Recorded) => Response | Promise<Response>): typeof fetch {
  return (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    const call: Recorded = {
      method: (init?.method ?? "GET").toUpperCase(),
      url,
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    };
    calls.push(call);
    return handler(call);
  }) as typeof fetch;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

const scope = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };
const target = { ...scope, policyId: "policy" };
const noSleep = async (): Promise<void> => undefined;

afterEach(() => {
  globalThis.fetch = realFetch;
  calls.length = 0;
});

describe("SDK endpoints", () => {
  test("SDK_ENDPOINTS covers all 5 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(5);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies"
    );
    expect(keys.filter((key) => key.endsWith("/policies/{policyId}"))).toHaveLength(4);
  });

  test("listPolicies issues GET with api-version and Authorization header", async () => {
    globalThis.fetch = mockFetch(() => jsonResponse({ value: [{ name: "policy" }], count: 1 }));
    const client = new ApiManagementClient({ token: "tok", fetchImpl: globalThis.fetch });

    const result = await client.listPolicies(scope);

    expect(result.count).toBe(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/policies"
    );
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2021-01-01-preview");
    expect(calls[0]?.headers.get("authorization")).toBe("Bearer tok");
  });

  test("getPolicy sends If-None-Match and export format", async () => {
    globalThis.fetch = mockFetch(() => jsonResponse({ properties: { value: "<policies/>" } }));
    const client = createClient({ fetchImpl: globalThis.fetch });

    const policy = await client.getPolicy(target, { ifNoneMatch: "\"abc\"", exportFormat: "rawxml" });

    expect(policy.properties?.value).toBe("<policies/>");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.pathname.endsWith("/policies/policy")).toBe(true);
    expect(calls[0]?.url.searchParams.get("format")).toBe("rawxml");
    expect(calls[0]?.headers.get("if-none-match")).toBe("\"abc\"");
    expect(calls[0]?.headers.get("authorization")).toBeNull();
  });

  test("getPolicyEntityTag returns the ETag header", async () => {
    globalThis.fetch = mockFetch(
      () => new Response(null, { status: 200, headers: { etag: "\"etag-1\"" } })
    );
    const client = createClient({ fetchImpl: globalThis.fetch });

    const etag = await client.getPolicyEntityTag(target);

    expect(etag).toBe("\"etag-1\"");
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("createOrUpdatePolicy sends PUT with JSON body and If-Match", async () => {
    globalThis.fetch = mockFetch((call) =>
      jsonResponse({ name: "policy", properties: JSON.parse(call.body ?? "{}").properties }, 201)
    );
    const client = createClient({ fetchImpl: globalThis.fetch });

    const created = await client.createOrUpdatePolicy(
      target,
      { properties: { value: "<policies/>", format: "xml" } },
      { ifMatch: "*" }
    );

    expect(created.properties?.format).toBe("xml");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("content-type")).toBe("application/json");
    expect(calls[0]?.headers.get("if-match")).toBe("*");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { value: "<policies/>", format: "xml" },
    });
  });

  test("deletePolicy resolves on 204 No Content", async () => {
    globalThis.fetch = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetchImpl: globalThis.fetch });

    await expect(client.deletePolicy(target, { ifMatch: "\"etag-1\"" })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("if-match")).toBe("\"etag-1\"");
  });

  test("429 responses honour Retry-After and then succeed", async () => {
    let attempt = 0;
    globalThis.fetch = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return jsonResponse({ error: { code: "TooManyRequests" } }, 429, { "retry-after": "0" });
      }
      return jsonResponse({ value: [] });
    });
    const client = createClient({ fetchImpl: globalThis.fetch, sleep: noSleep });

    const result = await client.listPolicies(scope);

    expect(result.value).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("non-retryable errors surface as ApiManagementError with Azure code", async () => {
    globalThis.fetch = mockFetch(() =>
      jsonResponse({ error: { code: "ResourceNotFound", message: "Policy not found" } }, 404)
    );
    const client = createClient({ fetchImpl: globalThis.fetch });

    const error = await client.getPolicy(target).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiManagementError);
    expect((error as ApiManagementError).status).toBe(404);
    expect((error as ApiManagementError).code).toBe("ResourceNotFound");
    expect((error as ApiManagementError).message).toBe("Policy not found");
  });

  test("retries are bounded and rethrow the last error", async () => {
    globalThis.fetch = mockFetch(() => new Response("upstream down", { status: 503 }));
    const client = createClient({ fetchImpl: globalThis.fetch, maxRetries: 2, sleep: noSleep });

    const error = await client.listPolicies(scope).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiManagementError);
    expect((error as ApiManagementError).status).toBe(503);
    expect(calls).toHaveLength(3);
  });

  test("abort signal cancels in-flight requests", async () => {
    const controller = new AbortController();
    controller.abort();
    globalThis.fetch = mockFetch(() => {
      throw new DOMException("The operation was aborted.", "AbortError");
    });
    const client = createClient({ fetchImpl: globalThis.fetch });

    const error = await client
      .listPolicies(scope, { signal: controller.signal })
      .catch((caught: unknown) => caught);

    expect((error as Error).name).toBe("AbortError");
    expect(calls).toHaveLength(1);
  });
});

describe("MCP tools", () => {
  test("MCP_TOOLS exposes one executable tool per OpenAPI operation with strict schemas", () => {
    expect(MCP_TOOLS).toHaveLength(5);
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.handler).toBe("function");
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(entry.inputSchema.safeParse({}).success).toBe(false);
    }
    const keys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(5);
  });

  test("policy_list_by_service validates input and calls the SDK", async () => {
    globalThis.fetch = mockFetch(() => jsonResponse({ value: [{ name: "policy" }] }));
    const server = createMcpServer({ fetchImpl: globalThis.fetch });

    const result = (await server.callTool("policy_list_by_service", scope)) as { value: unknown[] };

    expect(result.value).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
  });

  test("policy_create_or_update rejects a malformed policy payload", async () => {
    globalThis.fetch = mockFetch(() => jsonResponse({}));
    const server = createMcpServer({ fetchImpl: globalThis.fetch });

    await expect(
      server.callTool("policy_create_or_update", { ...target, policy: { properties: 5 } })
    ).rejects.toBeDefined();
    expect(calls).toHaveLength(0);
  });

  test("policy_create_or_update forwards the policy document", async () => {
    globalThis.fetch = mockFetch((call) => jsonResponse(JSON.parse(call.body ?? "{}"), 200));
    const server = createMcpServer({ fetchImpl: globalThis.fetch });

    const result = (await server.callTool("policy_create_or_update", {
      ...target,
      policy: { properties: { value: "<policies/>", format: "xml" } },
    })) as { properties?: { value?: string } };

    expect(result.properties?.value).toBe("<policies/>");
    expect(calls[0]?.method).toBe("PUT");
  });

  test("policy_delete requires If-Match and returns deleted", async () => {
    globalThis.fetch = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer({ fetchImpl: globalThis.fetch });

    await expect(server.callTool("policy_delete", target)).rejects.toBeDefined();
    const result = await server.callTool("policy_delete", { ...target, ifMatch: "\"etag-1\"" });

    expect(result).toEqual({ deleted: true });
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("unknown tool names are rejected", async () => {
    const server = createMcpServer({ fetchImpl: mockFetch(() => jsonResponse({})) });

    await expect(server.callTool("policy_missing", scope)).rejects.toThrow("Unknown MCP tool");
  });
});
