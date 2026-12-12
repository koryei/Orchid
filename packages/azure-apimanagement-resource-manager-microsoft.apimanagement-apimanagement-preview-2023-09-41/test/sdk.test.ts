import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  method: string;
  pathname: string;
  search: URLSearchParams;
  headers: Headers;
  body: string;
}

const calls: Recorded[] = [];
let server: ReturnType<typeof Bun.serve> | null = null;
let baseUrl = "";
let mode: "ok" | "retry" | "fail" | "badjson" | "empty" | "oversized" = "ok";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = await request.text();
      calls.push({
        method: request.method,
        pathname: url.pathname,
        search: url.searchParams,
        headers: request.headers,
        body,
      });
      if (mode === "retry" && calls.length === 1) {
        return new Response(JSON.stringify({ error: "busy" }), { status: 429, headers: { "Retry-After": "0" } });
      }
      if (mode === "fail") {
        return new Response(JSON.stringify({ error: { code: "NotFound" } }), { status: 404 });
      }
      if (mode === "badjson") {
        return new Response("{not-json", { status: 200 });
      }
      if (mode === "empty") {
        return new Response(null, { status: 204 });
      }
      if (mode === "oversized") {
        const filler = "x".repeat(256 * 1024);
        return new Response(JSON.stringify({ name: filler }), { status: 200 });
      }
      if (request.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: "\"abc123\"" } });
      }
      if (request.method === "DELETE") {
        return new Response(null, { status: 200 });
      }
      if (url.pathname.endsWith("/caches")) {
        return new Response(JSON.stringify({ value: [{ name: "redis", properties: { useFromLocation: "westus" } }] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ name: "redis", properties: { connectionString: "redis://x" } }), {
        status: 200,
        headers: { "Content-Type": "application/json", ETag: "\"get-etag\"" },
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server?.stop(true);
});

const scope = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "svc-1",
};

function reset(nextMode: typeof mode = "ok"): void {
  calls.length = 0;
  mode = nextMode;
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation of the Cache spec", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(6);
    expect(new Set(keys).size).toBe(6);
    expect(keys.filter((key) => key.startsWith("GET ")).length).toBe(2);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("Cache_"))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listByService sends GET with api-version, $top and $skip", async () => {
    reset();
    const client = new OrchidClient({ baseUrl, accessToken: "token-1", ...scope });
    const result = await client.caches.listByService({ top: 5, skip: 2 });
    expect(result.value?.[0]?.name).toBe("redis");
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1/caches"
    );
    expect(call?.search.get("api-version")).toBe("2023-09-01-preview");
    expect(call?.search.get("$top")).toBe("5");
    expect(call?.search.get("$skip")).toBe("2");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(call?.headers.get("Accept")).toBe("application/json");
  });

  test("listByService omits paging params when not provided", async () => {
    reset();
    const client = createClient({ baseUrl, ...scope });
    await client.caches.listByService();
    expect(calls[0]?.search.get("$top")).toBeNull();
    expect(calls[0]?.search.get("$skip")).toBeNull();
  });

  test("getEntityTag issues HEAD and returns the ETag header value", async () => {
    reset();
    const client = createClient({ baseUrl, ...scope });
    const etag = await client.caches.getEntityTag("cache-1");
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.pathname.endsWith("/caches/cache-1")).toBe(true);
    expect(etag).toBe("\"abc123\"");
  });

  test("getWithMeta keeps the response ETag beside the body", async () => {
    reset();
    const client = new OrchidClient({ baseUrl, ...scope });
    const response = await client.caches.getWithMeta("cache-1");
    expect(response.data.name).toBe("redis");
    expect(response.etag).toBe("\"get-etag\"");
    expect(response.status).toBe(200);
  });

  test("createOrUpdate sends a JSON PUT body with If-Match", async () => {
    reset();
    const client = new OrchidClient({ baseUrl, ...scope });
    const body = { properties: { connectionString: "redis://example" } };
    const created = await client.caches.createOrUpdate("cache-1", { body, ifMatch: "\"etag-1\"" });
    expect(created.name).toBe("redis");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("\"etag-1\"");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("createOrUpdate omits If-Match when not supplied", async () => {
    reset();
    const client = new OrchidClient({ baseUrl, ...scope });
    await client.caches.createOrUpdate("cache-1", { body: { properties: { description: "new" } } });
    expect(calls[0]?.headers.get("If-Match")).toBeNull();
  });

  test("update uses PATCH and delete uses DELETE with If-Match", async () => {
    reset();
    const client = new OrchidClient({ baseUrl, ...scope });
    await client.caches.update("cache-1", { body: { properties: { description: "d" } }, ifMatch: "\"e2\"" });
    await client.caches.delete("cache-1", "\"e2\"");
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(calls[0]?.headers.get("If-Match")).toBe("\"e2\"");
    expect(calls[1]?.headers.get("If-Match")).toBe("\"e2\"");
  });

  test("per-call scope overrides the client defaults", async () => {
    reset();
    const client = new OrchidClient({ baseUrl, ...scope });
    await client.caches.get("cache-9", { serviceName: "svc-override", apiVersion: "2099-01-01" });
    expect(calls[0]?.pathname).toContain("/service/svc-override/caches/cache-9");
    expect(calls[0]?.search.get("api-version")).toBe("2099-01-01");
  });

  test("path segments are URL-encoded", async () => {
    reset();
    const client = new OrchidClient({ baseUrl, ...scope });
    await client.caches.get("a/b c");
    expect(calls[0]?.pathname.endsWith("/caches/a%2Fb%20c")).toBe(true);
  });

  test("retries a 429 response and then succeeds", async () => {
    reset("retry");
    const client = new OrchidClient({ baseUrl, ...scope, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.caches.get("cache-1");
    expect(result.name).toBe("redis");
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with status and body on failure", async () => {
    reset("fail");
    const client = new OrchidClient({ baseUrl, ...scope, maxRetries: 0 });
    const error = await client.caches.get("cache-1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ error: { code: "NotFound" } });
    }
  });

  test("tolerates an empty 204 response body", async () => {
    reset("empty");
    const client = new OrchidClient({ baseUrl, ...scope });
    await expect(client.caches.delete("cache-1", "\"e\"")).resolves.toBeUndefined();
  });

  test("rejects malformed JSON on a successful response", async () => {
    reset("badjson");
    const client = new OrchidClient({ baseUrl, ...scope, maxRetries: 0 });
    await expect(client.caches.get("cache-1")).rejects.toThrow("Malformed JSON response");
  });

  test("decodes an oversized response body", async () => {
    reset("oversized");
    const client = new OrchidClient({ baseUrl, ...scope });
    const result = await client.caches.get("cache-1");
    expect(result.name?.length).toBe(256 * 1024);
  });

  test("rejects missing scope values and cross-origin base URLs", async () => {
    const client = new OrchidClient({ baseUrl });
    await expect(client.caches.get("cache-1")).rejects.toThrow("Missing subscriptionId");
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/caches")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in header values", async () => {
    reset();
    const client = new OrchidClient({ baseUrl, ...scope, headers: { "X-Test": "ok\r\nInjected: 1" } });
    await expect(client.caches.get("cache-1")).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    reset();
    const controller = new AbortController();
    const client = new OrchidClient({ baseUrl, ...scope, maxRetries: 0, timeoutMs: 5_000 });
    const pending = client.caches.get("cache-1", { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toThrow();
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("cache_list_by_service handler executes the SDK call", async () => {
    reset();
    const tools = createMcpTools(new OrchidClient({ baseUrl, ...scope }));
    const tool = tools.find((entry) => entry.name === "cache_list_by_service");
    if (!tool) {
      throw new Error("cache_list_by_service tool missing");
    }
    const result = await tool.handler({ top: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("redis");
    expect(calls[0]?.search.get("$top")).toBe("1");
  });

  test("cache_get_entity_tag handler returns the ETag text", async () => {
    reset();
    const server = createMcpServer(new OrchidClient({ baseUrl, ...scope }));
    const result = await server.callTool("cache_get_entity_tag", { cacheId: "cache-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("\"abc123\"");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    reset("fail");
    const server = createMcpServer(new OrchidClient({ baseUrl, ...scope, maxRetries: 0 }));
    const invalid = await server.callTool("cache_get", { cacheId: "" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("cache_get", { cacheId: "cache-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("cache_delete handler returns a confirmation and unknown tools fail", async () => {
    reset();
    const server = createMcpServer(new OrchidClient({ baseUrl, ...scope }));
    const deleted = await server.callTool("cache_delete", { cacheId: "cache-1", ifMatch: "\"e\"" });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("deleted cache-1");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
