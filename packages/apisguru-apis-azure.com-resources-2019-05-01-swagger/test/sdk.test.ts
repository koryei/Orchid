import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ResourceManagementClient,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with unique keys", () => {
    expect(SDK_ENDPOINTS).toHaveLength(62);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/resourcegroups");
    expect(keys).toContain("GET /{resourceId}");
    expect(keys).toContain("POST /providers/Microsoft.Resources/calculateTemplateHash");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ResourceManagementClient", () => {
  test("resourceGroupsList hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "rg1", location: "eastus" }] }));
    const client = new ResourceManagementClient({ fetch });
    const result = await client.resourceGroupsList("sub-1", { top: 5, filter: "tagName eq 'a'" });
    expect(Array.isArray(result["value"])).toBe(true);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-1/resourcegroups");
    expect(url.searchParams.get("api-version")).toBe("2019-05-01");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$filter")).toBe("tagName eq 'a'");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends the bearer token and JSON body for PUT requests", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "/subscriptions/s/resourceGroups/rg" }, 201));
    const client = createClient({ fetch, accessToken: "token-abc" });
    const created = await client.resourceGroupsCreateOrUpdate("s", "rg", {
      location: "eastus",
      tags: { env: "test" },
    });
    expect(created["id"]).toBe("/subscriptions/s/resourceGroups/rg");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "eastus", tags: { env: "test" } });
  });

  test("resourceGroupsGet uses a custom base URL and honours path params", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "myGroup", location: "westus" }));
    const client = new ResourceManagementClient({ fetch, baseUrl: "https://example.test/arm/" });
    const group = await client.resourceGroupsGet("sub-9", "myGroup");
    expect(group["name"]).toBe("myGroup");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/arm/subscriptions/sub-9/resourcegroups/myGroup");
  });

  test("HEAD existence probes return booleans for 204 and 404", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 204 }) : new Response(null, { status: 404 })
    );
    const client = new ResourceManagementClient({ fetch, maxRetries: 0 });
    expect(await client.resourceGroupsCheckExistence("s", "rg")).toBe(true);
    expect(await client.resourceGroupsCheckExistence("s", "rg")).toBe(false);
    expect(calls.map((call) => call.method)).toEqual(["HEAD", "HEAD"]);
  });

  test("resource id path keeps slashes while encoding unsafe segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "/subscriptions/s" }));
    const client = new ResourceManagementClient({ fetch });
    await client.resourcesGetById("/subscriptions/s/resourceGroups/rg/providers/Microsoft.Storage/storageAccounts/sa");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/s/resourceGroups/rg/providers/Microsoft.Storage/storageAccounts/sa"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-05-01");
  });

  test("rejects missing path params and unsupported protocols", () => {
    const client = new ResourceManagementClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/providers")).toThrow(
      "Missing required path parameter: subscriptionId"
    );
    expect(() => new ResourceManagementClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.buildUrl("/{resourceId}", { resourceId: "a\r\nb" })).toThrow(
      "Unsafe path parameter"
    );
  });

  test("retries 429 honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" })
        : json({ value: [] })
    );
    const client = new ResourceManagementClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new ResourceManagementClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.tagsList("s").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const notFound = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new ResourceManagementClient({ fetch: notFound.fetch, maxRetries: 3 });
    await expect(client.resourceGroupsGet("s", "missing")).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    const brokenClient = new ResourceManagementClient({ fetch: broken.fetch, maxRetries: 0 });
    await expect(brokenClient.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const client = new ResourceManagementClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("resource_groups_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "rg1", location: "eastus" }));
    const tools = createMcpTools(new ResourceManagementClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "resource_groups_get");
    if (!tool) {
      throw new Error("resource_groups_get tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub-1", resourceGroupName: "rg1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"name\":\"rg1\",\"location\":\"eastus\"}");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourcegroups/rg1"
    );
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new ResourceManagementClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("resources_list", {});
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("resources_list", { subscriptionId: "sub-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error and listTools covers all endpoints", async () => {
    const server = createMcpServer(new ResourceManagementClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-azure.com-resources-2019-05-01-swagger");
    expect(server.version).toBe("2019-05-01");
  });
});
