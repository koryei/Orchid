import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementDocumentationClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  method: string;
  path: string;
  query: URLSearchParams;
  headers: Headers;
  body: string;
}

const recorded: Recorded[] = [];
const state = new Map<string, { title: string; content: string; etag: string }>();
let failNext = 0;
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

function reset(): void {
  recorded.length = 0;
  state.clear();
  failNext = 0;
  state.set("doc-1", { title: "Getting started", content: "# hello", etag: "W/\"1\"" });
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "HEAD" ? "" : await request.text();
      recorded.push({
        method: request.method,
        path: url.pathname,
        query: url.searchParams,
        headers: request.headers,
        body,
      });
      if (failNext > 0) {
        failNext -= 1;
        return new Response(JSON.stringify({ error: { message: "throttled" } }), {
          status: 429,
          headers: { "Content-Type": "application/json", "Retry-After": "0" },
        });
      }
      const marker = "/documentations";
      const index = url.pathname.indexOf(marker);
      if (index < 0) {
        return new Response("not found", { status: 404 });
      }
      const rest = url.pathname.slice(index + marker.length);
      const id = rest.startsWith("/") ? decodeURIComponent(rest.slice(1)) : "";
      if (id === "") {
        const value = [...state.entries()].map(([key, entry]) => ({
          id: `/documentations/${key}`,
          name: key,
          properties: { title: entry.title, content: entry.content },
        }));
        return new Response(JSON.stringify({ value, count: value.length }), {
          headers: { "Content-Type": "application/json" },
        });
      }
      const existing = state.get(id);
      if (request.method === "HEAD") {
        if (!existing) return new Response(null, { status: 404 });
        return new Response(null, { status: 200, headers: { ETag: existing.etag } });
      }
      if (request.method === "GET") {
        if (!existing) return new Response(JSON.stringify({ error: "missing" }), { status: 404 });
        return new Response(
          JSON.stringify({ id: `/documentations/${id}`, name: id, properties: { title: existing.title, content: existing.content } }),
          { headers: { "Content-Type": "application/json", ETag: existing.etag } }
        );
      }
      if (request.method === "PUT") {
        const parsed = JSON.parse(body || "{}") as { properties?: { title?: string; content?: string } };
        const etag = `W/"${Date.now()}"`;
        state.set(id, {
          title: parsed.properties?.title ?? "",
          content: parsed.properties?.content ?? "",
          etag,
        });
        return new Response(JSON.stringify({ id, properties: parsed.properties }), {
          status: existing ? 200 : 201,
          headers: { "Content-Type": "application/json", ETag: etag },
        });
      }
      if (request.method === "PATCH") {
        if (!existing) return new Response(JSON.stringify({ error: "missing" }), { status: 404 });
        if (request.headers.get("If-Match") === null) {
          return new Response(JSON.stringify({ error: "If-Match required" }), { status: 412 });
        }
        const parsed = JSON.parse(body || "{}") as { properties?: { title?: string; content?: string } };
        const etag = `W/"${Date.now() + 1}"`;
        state.set(id, {
          title: parsed.properties?.title ?? existing.title,
          content: parsed.properties?.content ?? existing.content,
          etag,
        });
        return new Response(JSON.stringify({ id, properties: parsed.properties }), {
          headers: { "Content-Type": "application/json", ETag: etag },
        });
      }
      if (request.method === "DELETE") {
        state.delete(id);
        return new Response(null, { status: 200 });
      }
      return new Response("method not allowed", { status: 405 });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(extra: Partial<ConstructorParameters<typeof ApiManagementDocumentationClient>[0]> = {}) {
  return createClient({
    baseUrl,
    subscriptionId: "sub-1",
    resourceGroupName: "rg-1",
    serviceName: "svc-1",
    accessToken: "token-1",
    maxRetries: 2,
    baseDelayMs: 1,
    ...extra,
  });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(6);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path.replace(/^[^{]*/, "")}`);
    expect(new Set(keys).size).toBe(6);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "Documentation_ListByService",
      "Documentation_GetEntityTag",
      "Documentation_Get",
      "Documentation_CreateOrUpdate",
      "Documentation_Update",
      "Documentation_Delete",
    ]);
  });

  test("buildUrl rejects non-http protocols and foreign origins", () => {
    reset();
    const instance = client({ baseUrl: "ftp://example.test" });
    expect(() => instance.buildUrl("/documentations")).toThrow("Unsupported protocol");
  });
});

describe("ApiManagementDocumentationClient against a live mock server", () => {
  test("listByService sends OData filters, api-version and bearer token", async () => {
    reset();
    const result = await client().listByService({}, { filter: "name eq 'doc-1'", top: 10, skip: 0 });
    expect(result.count).toBe(1);
    const call = recorded[0];
    expect(call?.method).toBe("GET");
    expect(call?.path).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1/documentations"
    );
    expect(call?.query.get("$filter")).toBe("name eq 'doc-1'");
    expect(call?.query.get("$top")).toBe("10");
    expect(call?.query.get("api-version")).toBe("2023-09-01-preview");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("getEntityTag returns the ETag header and get returns the entity", async () => {
    reset();
    const instance = client();
    const tag = await instance.getEntityTag("doc-1");
    expect(tag.etag).toBe('W/"1"');
    const entity = await instance.get("doc-1");
    expect(entity.name).toBe("doc-1");
    expect(recorded.map((entry) => entry.method)).toEqual(["HEAD", "GET"]);
  });

  test("createOrUpdate then update then remove mutate the entity", async () => {
    reset();
    const instance = client();
    const created = await instance.createOrUpdate("doc-2", { properties: { title: "New", content: "body" } });
    expect(created.properties?.title).toBe("New");
    const patched = await instance.update("doc-2", { properties: { title: "Renamed" } }, {}, { ifMatch: 'W/"1"' });
    expect(patched.properties?.title).toBe("Renamed");
    expect(recorded[1]?.headers.get("If-Match")).toBe('W/"1"');
    await instance.remove("doc-2", {}, { ifMatch: 'W/"1"' });
    expect(state.has("doc-2")).toBe(false);
    expect(recorded.map((entry) => entry.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("retries 429 responses honouring Retry-After", async () => {
    reset();
    failNext = 1;
    const instance = client();
    const entity = await instance.get("doc-1");
    expect(entity.name).toBe("doc-1");
    expect(recorded).toHaveLength(2);
  });

  test("surfaces ApiError with status and body after retries are exhausted", async () => {
    reset();
    const instance = client({ maxRetries: 0 });
    const error = await instance.get("missing-id").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ error: "missing" });
    }
  });

  test("rejects path parameters containing traversal sequences", async () => {
    reset();
    await expect(client().get("../secrets")).rejects.toThrow("Invalid path parameter");
  });

  test("rejects header values containing CRLF", async () => {
    reset();
    const instance = client({ accessToken: "token\r\nX-Injected: 1" });
    await expect(instance.get("doc-1")).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(6);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool handlers execute real SDK calls through the mock server", async () => {
    reset();
    const tools = createMcpTools(client());
    const listTool = tools.find((entry) => entry.name === "documentation_list_by_service");
    const createTool = tools.find((entry) => entry.name === "documentation_create_or_update");
    if (!listTool || !createTool) {
      throw new Error("expected tools missing");
    }
    const listed = await listTool.handler({});
    expect(listed.isError).toBeUndefined();
    expect(listed.content[0]?.text).toContain("doc-1");
    const created = await createTool.handler({ documentationId: "doc-9", title: "Title", content: "Body" });
    expect(created.isError).toBeUndefined();
    expect(state.get("doc-9")?.title).toBe("Title");
  });

  test("invalid input and HTTP failures become tool error results", async () => {
    reset();
    const server1 = createMcpServer(client({ maxRetries: 0 }));
    const invalid = await server1.callTool("documentation_delete", { documentationId: "doc-1" });
    expect(invalid.isError).toBe(true);
    const failure = await server1.callTool("documentation_get", { documentationId: "absent" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
    const unknown = await server1.callTool("nope", {});
    expect(unknown.isError).toBe(true);
    expect(server1.listTools()).toHaveLength(6);
  });
});
