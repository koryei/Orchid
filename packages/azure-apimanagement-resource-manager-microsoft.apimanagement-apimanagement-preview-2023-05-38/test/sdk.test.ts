import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type ClientOptions } from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  method: string;
  path: string;
  search: string;
  headers: Headers;
  body: string;
}

let server: ReturnType<typeof Bun.serve> | null = null;
let baseUrl = "";
const recorded: Recorded[] = [];
let tagCounter = 0;

function resetLog(): void {
  recorded.length = 0;
}

function serviceOf(pathname: string): string {
  const segments = pathname.split("/").filter(Boolean);
  const index = segments.indexOf("service");
  return index >= 0 ? segments[index + 1] ?? "" : "";
}

function parseJson(text: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(text);
    return typeof parsed === "object" && parsed !== null ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = await request.text();
      recorded.push({
        method: request.method,
        path: url.pathname,
        search: url.search,
        headers: new Headers(request.headers),
        body,
      });
      const segments = url.pathname.split("/").filter(Boolean);
      const last = segments[segments.length - 1] ?? "";
      const service = serviceOf(url.pathname);
      const isHead = request.method === "HEAD";

      if (service === "fail") {
        return new Response(JSON.stringify({ error: { message: "boom" } }), {
          status: 500,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (service === "retry" && recorded.filter((r) => serviceOf(r.path) === "retry").length === 1) {
        return new Response("{}", { status: 429, headers: { "Retry-After": "0" } });
      }
      if (service === "malformed") {
        return new Response("{not-json", { status: 200 });
      }
      if (isHead) {
        return new Response(null, { status: 200, headers: { ETag: "\"etag-1\"" } });
      }
      if (request.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (last === "apiLinks" || last === "operationLinks" || last === "productLinks" || last === "tags") {
        return new Response(JSON.stringify({ value: [], count: 0, nextLink: "https://next.test/2" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (request.method === "PUT" || request.method === "PATCH") {
        tagCounter += 1;
        const payload = parseJson(body);
        const properties = typeof payload.properties === "object" ? payload.properties : {};
        return new Response(JSON.stringify({ id: `tag-${tagCounter}`, name: last, properties }), {
          status: 200,
          headers: { "Content-Type": "application/json", ETag: "\"etag-2\"" },
        });
      }
      return new Response(JSON.stringify({ id: last, name: last, properties: { displayName: "Example" } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server?.stop(true);
  server = null;
});

function client(overrides: Partial<ClientOptions> = {}): OrchidClient {
  return new OrchidClient({
    baseUrl,
    subscriptionId: "sub-1",
    resourceGroupName: "rg-1",
    serviceName: "svc-1",
    maxRetries: 0,
    ...overrides,
  });
}

const TAGS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tags";
const TAGS_BASE =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1/tags";

describe("SDK endpoint manifest", () => {
  test("covers all 18 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(18);
    expect(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).size).toBe(18);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS[0]).toEqual({
      method: "GET",
      path: TAGS_TEMPLATE,
      operationId: "Tag_ListByService",
    });
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toContain("Tag_Delete");
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toContain("TagProductLink_Delete");
  });
});

describe("OrchidClient against a local mock server", () => {
  test("listTags issues GET with api-version and OData query params", async () => {
    resetLog();
    const response = await client().listTags({ filter: "name eq 'a'", top: 5 });
    expect(response.value).toEqual([]);
    expect(response.nextLink).toBe("https://next.test/2");
    expect(recorded[0]?.method).toBe("GET");
    expect(recorded[0]?.path).toBe(TAGS_BASE);
    const search = new URLSearchParams(recorded[0]?.search ?? "");
    expect(search.get("api-version")).toBe("2023-05-01-preview");
    expect(search.get("$filter")).toBe("name eq 'a'");
    expect(search.get("$top")).toBe("5");
  });

  test("getTagEntityState returns the ETag from a HEAD response", async () => {
    resetLog();
    const state = await client().getTagEntityState("tag-1");
    expect(state.status).toBe(200);
    expect(state.etag).toBe("\"etag-1\"");
    expect(recorded[0]?.method).toBe("HEAD");
    expect(recorded[0]?.path).toBe(`${TAGS_BASE}/tag-1`);
  });

  test("getTag decodes the entity payload", async () => {
    const tag = await client().getTag("tag-1");
    expect(tag.id).toBe("tag-1");
    expect(tag.properties).toEqual({ displayName: "Example" });
  });

  test("createOrUpdateTag sends the JSON body and If-Match header", async () => {
    resetLog();
    const tag = await client().createOrUpdateTag(
      "tag-2",
      { properties: { displayName: "Payment" } },
      { ifMatch: "*" }
    );
    expect(tag.name).toBe("tag-2");
    expect(tag.properties).toEqual({ displayName: "Payment" });
    expect(recorded[0]?.method).toBe("PUT");
    expect(recorded[0]?.headers.get("If-Match")).toBe("*");
    expect(recorded[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(recorded[0]?.body ?? "{}")).toEqual({ properties: { displayName: "Payment" } });
  });

  test("updateTag uses PATCH and deleteTag resolves on 204", async () => {
    resetLog();
    const updated = await client().updateTag("tag-3", { properties: { displayName: "New" } });
    expect(updated.name).toBe("tag-3");
    expect(updated.properties).toEqual({ displayName: "New" });
    expect(recorded[0]?.method).toBe("PATCH");
    await expect(client().deleteTag("tag-3", { ifMatch: "\"etag-2\"" })).resolves.toBeUndefined();
    expect(recorded[1]?.method).toBe("DELETE");
    expect(recorded[1]?.headers.get("If-Match")).toBe("\"etag-2\"");
  });

  test("link operations hit the nested collection paths", async () => {
    resetLog();
    const c = client();
    await c.listTagApiLinks("tag-1", { top: 2 });
    await c.getTagApiLink("tag-1", "link-1");
    await c.createOrUpdateTagApiLink("tag-1", "link-1", { properties: { apiId: "/apis/a" } });
    await c.deleteTagApiLink("tag-1", "link-1");
    await c.listTagOperationLinks("tag-1");
    await c.getTagOperationLink("tag-1", "op-1");
    await c.createOrUpdateTagOperationLink("tag-1", "op-1", { properties: { operationId: "get" } });
    await c.deleteTagOperationLink("tag-1", "op-1");
    await c.listTagProductLinks("tag-1");
    await c.getTagProductLink("tag-1", "prod-1");
    await c.createOrUpdateTagProductLink("tag-1", "prod-1", { properties: { productId: "/products/p" } });
    await c.deleteTagProductLink("tag-1", "prod-1");

    const paths = recorded.map((r) => `${r.method} ${r.path.replace(TAGS_BASE, "")}`);
    expect(paths).toEqual([
      "GET /tag-1/apiLinks",
      "GET /tag-1/apiLinks/link-1",
      "PUT /tag-1/apiLinks/link-1",
      "DELETE /tag-1/apiLinks/link-1",
      "GET /tag-1/operationLinks",
      "GET /tag-1/operationLinks/op-1",
      "PUT /tag-1/operationLinks/op-1",
      "DELETE /tag-1/operationLinks/op-1",
      "GET /tag-1/productLinks",
      "GET /tag-1/productLinks/prod-1",
      "PUT /tag-1/productLinks/prod-1",
      "DELETE /tag-1/productLinks/prod-1",
    ]);
  });

  test("sends subscription key and bearer token headers", async () => {
    resetLog();
    const c = createClient({
      baseUrl,
      subscriptionKey: "key-1",
      bearerToken: "token-1",
      headers: { "x-custom": "1" },
    });
    await c.getTag("tag-9");
    expect(recorded[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("key-1");
    expect(recorded[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(recorded[0]?.headers.get("x-custom")).toBe("1");
  });

  test("surfaces ApiError with status and body on failure", async () => {
    const c = client({ serviceName: "fail" });
    const error = await c.getTag("tag-1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toEqual({ error: { message: "boom" } });
    }
  });

  test("retries a 429 response honouring Retry-After", async () => {
    resetLog();
    const c = client({ serviceName: "retry", maxRetries: 1, baseDelayMs: 1 });
    await expect(c.getTag("tag-1")).resolves.toBeDefined();
    expect(recorded).toHaveLength(2);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const c = client({ serviceName: "malformed" });
    await expect(c.getTag("tag-1")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection and cross-origin URLs", async () => {
    const bad = client({ baseUrl: "ftp://example.test" });
    expect(() => bad.buildUrl("/tags")).toThrow("Unsupported protocol");
    const injecting = client({ headers: { "x-bad": "a\r\nb" } });
    await expect(injecting.getTag("tag-1")).rejects.toThrow("Invalid CRLF sequence");
  });

  test("encodes path segments so traversal cannot escape the collection", () => {
    const c = client();
    const url = c.buildUrl(c.tagsPath("../secrets", "a/b"));
    expect(url.pathname).toContain("/tags/..%2Fsecrets/a%2Fb");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(18);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_tags handler executes the SDK call and returns JSON text", async () => {
    resetLog();
    const tools = createMcpTools(client());
    const tool = tools.find((entry) => entry.name === "list_tags");
    if (!tool) {
      throw new Error("list_tags tool missing");
    }
    const result = await tool.handler({ top: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("\"value\"");
    expect(recorded[0]?.path).toBe(TAGS_BASE);
  });

  test("delete_tag_product_link handler resolves through the server", async () => {
    resetLog();
    const result = await createMcpServer(client()).callTool("delete_tag_product_link", {
      tagId: "tag-1",
      productLinkId: "prod-1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ deleted: "prod-1" }));
    expect(recorded[0]?.method).toBe("DELETE");
  });

  test("reports validation and HTTP failures as tool errors", async () => {
    const invalid = await MCP_SERVER.callTool("get_tag", {});
    expect(invalid.isError).toBe(true);
    const failing = await createMcpServer(client({ serviceName: "fail" })).callTool("get_tag", {
      tagId: "tag-1",
    });
    expect(failing.isError).toBe(true);
    expect(failing.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const other = createMcpServer(client());
    expect(other.listTools()).toHaveLength(18);
    const result = await other.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
  });
});
