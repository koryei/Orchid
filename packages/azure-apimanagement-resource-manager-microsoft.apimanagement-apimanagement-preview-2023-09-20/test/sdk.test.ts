import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  method: string;
  path: string;
  search: string;
  headers: Headers;
  body: string;
}

type Handler = (request: Request, url: URL, call: number) => Response | Promise<Response>;

const servers: Array<{ stop: (force?: boolean) => void }> = [];

function startServer(handler: Handler): { baseUrl: string; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "HEAD" ? "" : await request.text();
      calls.push({
        method: request.method,
        path: url.pathname,
        search: url.search,
        headers: request.headers,
        body,
      });
      return handler(request, url, calls.length);
    },
  });
  servers.push(server);
  return { baseUrl: `http://127.0.0.1:${server.port}`, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

afterEach(() => {
  while (servers.length > 0) {
    servers.pop()?.stop(true);
  }
});

const RESOURCE = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };
const CONTENT_TYPE = { ...RESOURCE, contentTypeId: "page" };
const CONTENT_ITEM = { ...CONTENT_TYPE, contentItemId: "item-1" };

const SERVICE_PREFIX = "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1";

describe("SDK endpoint manifest", () => {
  test("covers all nine OpenAPI operations exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(9);
    expect(new Set(keys).size).toBe(9);
    expect(keys).toContain("HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/contentTypes/{contentTypeId}/contentItems/{contentItemId}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("contentTypeListByService hits the contentTypes path with api-version", async () => {
    const { baseUrl, calls } = startServer(() => json({ value: [{ name: "page" }], count: 1 }));
    const client = new OrchidClient({ baseUrl });
    const result = await client.contentTypeListByService(RESOURCE);
    expect(result.count).toBe(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.path).toBe(`${SERVICE_PREFIX}/contentTypes`);
    expect(calls[0]?.search).toBe("?api-version=2023-09-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("contentTypeCreateOrUpdate sends If-Match, bearer auth and a JSON body", async () => {
    const { baseUrl, calls } = startServer(() => json({ name: "page", properties: { id: "page" } }, 201));
    const client = new OrchidClient({ baseUrl, accessToken: "token-1" });
    const created = await client.contentTypeCreateOrUpdate(
      CONTENT_TYPE,
      { properties: { id: "page", name: "Page" } },
      { ifMatch: "etag-1" }
    );
    expect(created.name).toBe("page");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.path).toBe(`${SERVICE_PREFIX}/contentTypes/page`);
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { id: "page", name: "Page" } });
  });

  test("contentItemGetEntityTag reads the ETag header from a HEAD request", async () => {
    const { baseUrl, calls } = startServer(
      () => new Response(null, { status: 200, headers: { ETag: "W/\"tag-9\"" } })
    );
    const client = new OrchidClient({ baseUrl });
    const etag = await client.contentItemGetEntityTag(CONTENT_ITEM);
    expect(etag).toBe("W/\"tag-9\"");
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.path).toBe(`${SERVICE_PREFIX}/contentTypes/page/contentItems/item-1`);
  });

  test("contentItemDelete resolves on 204 and contentItemGet returns the contract", async () => {
    let call = 0;
    const { baseUrl, calls } = startServer(() => {
      call += 1;
      return call === 1
        ? new Response(null, { status: 204 })
        : json({ name: "item-1", properties: { title: "Hello" } });
    });
    const client = new OrchidClient({ baseUrl });
    await expect(client.contentItemDelete(CONTENT_ITEM, { ifMatch: "*" })).resolves.toBeUndefined();
    const item = await client.contentItemGet(CONTENT_ITEM);
    expect(item.properties?.title).toBe("Hello");
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[1]?.method).toBe("GET");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    let call = 0;
    const { baseUrl, calls } = startServer(() => {
      call += 1;
      if (call === 1) {
        return json({ message: "slow down" }, 429, { "Retry-After": "0" });
      }
      if (call === 2) {
        return json({ value: [] });
      }
      return json({ message: "down" }, 503);
    });
    const client = new OrchidClient({ baseUrl, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.contentTypeListByService(RESOURCE)).resolves.toEqual({ value: [] });
    const error = await client.contentTypeGet(CONTENT_TYPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(4);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const { baseUrl, calls } = startServer((_request, url) =>
      url.pathname.endsWith("/contentTypes")
        ? new Response("{not-json", { status: 200 })
        : json({ error: { message: "bad" } }, 401)
    );
    const client = new OrchidClient({ baseUrl, maxRetries: 3 });
    await expect(client.contentTypeGet(CONTENT_TYPE)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
    await expect(client.contentTypeListByService(RESOURCE)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects non-http protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/x")).toThrow("Unsupported protocol");
    const { baseUrl } = startServer(() => json({}));
    const injectable = new OrchidClient({
      baseUrl,
      headers: { "X-Test": "value\r\nX-Evil: 1" },
      maxRetries: 0,
    });
    await expect(injectable.contentTypeGet(CONTENT_TYPE)).rejects.toThrow("Invalid CRLF");
    expect(() => injectable.contentTypePath({ ...CONTENT_TYPE, contentTypeId: "" })).toThrow(
      "Missing path parameter"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(9);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("content_type_list_by_service handler executes the SDK call", async () => {
    const { baseUrl, calls } = startServer(() => json({ value: [{ name: "page" }] }));
    const tools = createMcpTools(new OrchidClient({ baseUrl }));
    const tool = tools.find((entry) => entry.name === "content_type_list_by_service");
    if (!tool) {
      throw new Error("content_type_list_by_service tool missing");
    }
    const result = await tool.handler(RESOURCE);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [{ name: "page" }] });
    expect(calls[0]?.path).toBe(`${SERVICE_PREFIX}/contentTypes`);
  });

  test("content_item_create_or_update validates input and reports HTTP failures", async () => {
    const { baseUrl } = startServer(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ baseUrl, maxRetries: 0 }));
    const invalid = await server.callTool("content_item_create_or_update", {
      ...CONTENT_ITEM,
      body: { properties: { unknownField: "x" } },
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("content_item_create_or_update", {
      ...CONTENT_ITEM,
      body: { properties: { title: "Hello" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("content_item_get_entity_tag and unknown tools", async () => {
    const { baseUrl } = startServer(
      () => new Response(null, { status: 200, headers: { ETag: "\"tag-1\"" } })
    );
    const server = createMcpServer(new OrchidClient({ baseUrl }));
    const tag = await server.callTool("content_item_get_entity_tag", CONTENT_ITEM);
    expect(tag.isError).toBeUndefined();
    expect(tag.content[0]?.text).toBe("\"tag-1\"");
    const missing = await server.callTool("does_not_exist", {});
    expect(missing.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });
});
