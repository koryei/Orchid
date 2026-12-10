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
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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
const contentTypeScope = { ...scope, contentTypeId: "page" };
const contentItemScope = { ...contentTypeScope, contentItemId: "item-1" };

const servicePrefix =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1";

const templatePrefix =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const contentTypeCollection = {
  value: [{ id: "/contentTypes/page", name: "page", properties: { id: "page" } }],
  count: 1,
  nextLink: "https://management.azure.com/next?api-version=2020-06-01-preview",
};

const contentItemContract = {
  id: "/contentItems/item-1",
  name: "item-1",
  properties: { content: { title: "Welcome" } },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${templatePrefix}/contentTypes`,
      `GET ${templatePrefix}/contentTypes/{contentTypeId}`,
      `PUT ${templatePrefix}/contentTypes/{contentTypeId}`,
      `DELETE ${templatePrefix}/contentTypes/{contentTypeId}`,
      `GET ${templatePrefix}/contentTypes/{contentTypeId}/contentItems`,
      `HEAD ${templatePrefix}/contentTypes/{contentTypeId}/contentItems/{contentItemId}`,
      `GET ${templatePrefix}/contentTypes/{contentTypeId}/contentItems/{contentItemId}`,
      `PUT ${templatePrefix}/contentTypes/{contentTypeId}/contentItems/{contentItemId}`,
      `DELETE ${templatePrefix}/contentTypes/{contentTypeId}/contentItems/{contentItemId}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("contentTypeListByService sends api-version and decodes the collection", async () => {
    const { fetch, calls } = mockFetch(() => json(contentTypeCollection));
    const client = new OrchidClient({ fetch });
    const result = await client.contentTypeListByService(scope);
    expect(result).toEqual(contentTypeCollection);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${servicePrefix}/contentTypes`);
    expect(url.searchParams.get("api-version")).toBe("2020-06-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("list operations follow the nextLink when one is supplied", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.contentTypeListByService(scope, { nextLink: "/next-page" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/next-page");
    expect(url.searchParams.get("api-version")).toBe("2020-06-01-preview");
  });

  test("contentTypeGet encodes the content type id in the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "page" }));
    const client = new OrchidClient({ fetch });
    await client.contentTypeGet({ ...scope, contentTypeId: "page item/1" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${servicePrefix}/contentTypes/page%20item%2F1`
    );
    expect(calls[0]?.method).toBe("GET");
  });

  test("contentTypeCreateOrUpdate sends JSON body and If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "page" }, 201));
    const client = new OrchidClient({ fetch });
    const body = { properties: { id: "page", name: "Page" } };
    await client.contentTypeCreateOrUpdate(contentTypeScope, body, { ifMatch: "W/\"etag-1\"" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe("W/\"etag-1\"");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("contentTypeDelete resolves for a 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.contentTypeDelete(contentTypeScope, { ifMatch: "*" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("contentItemListByService targets the nested contentItems path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [contentItemContract] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    await client.contentItemListByService(contentTypeScope);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${servicePrefix}/contentTypes/page/contentItems`
    );
    expect(calls[0]?.method).toBe("GET");
  });

  test("contentItemGetEntityTag issues HEAD and surfaces the ETag", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: "W/\"item-etag\"" } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.contentItemGetEntityTag(contentItemScope);
    expect(result).toEqual({ etag: "W/\"item-etag\"" });
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${servicePrefix}/contentTypes/page/contentItems/item-1`
    );
  });

  test("contentItemGet and contentItemCreateOrUpdate round-trip the contract", async () => {
    const { fetch, calls } = mockFetch(() => json(contentItemContract));
    const client = new OrchidClient({ fetch });
    const fetched = await client.contentItemGet(contentItemScope);
    expect(fetched).toEqual(contentItemContract);
    await client.contentItemCreateOrUpdate(contentItemScope, contentItemContract);
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT"]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(contentItemContract);
  });

  test("contentItemDelete forwards the required If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.contentItemDelete(contentItemScope, { ifMatch: "W/\"x\"" });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("W/\"x\"");
  });

  test("getToken result is attached as the Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, getToken: () => "Bearer abc123" });
    await client.contentTypeListByService(scope);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer abc123");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "slow down" } }, 429, { "Retry-After": "0" }) : json({})
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.contentTypeGet(contentTypeScope)).resolves.toEqual({});
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.contentTypeGet(contentTypeScope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "nope" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.contentTypeGet(contentTypeScope)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.contentTypeGet(contentTypeScope)).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects non-http base URLs and empty path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/contentTypes")).toThrow("Unsupported protocol");
    expect(() => client.contentTypeGet({ ...scope, contentTypeId: "" })).toThrow(
      "must not be empty"
    );
  });

  test("rejects CRLF injection in configured header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nb" }, maxRetries: 0 });
    await expect(client.contentTypeGet(contentTypeScope)).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool handlers execute the matching SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const byName = new Map(tools.map((tool) => [tool.name, tool]));
    const invocations: [string, unknown][] = [
      ["content_type_list_by_service", scope],
      ["content_type_get", contentTypeScope],
      ["content_type_create_or_update", { ...contentTypeScope, body: { properties: {} } }],
      ["content_type_delete", { ...contentTypeScope, ifMatch: "*" }],
      ["content_item_list_by_service", contentTypeScope],
      ["content_item_get_entity_tag", contentItemScope],
      ["content_item_get", contentItemScope],
      ["content_item_create_or_update", { ...contentItemScope, body: { properties: {} } }],
      ["content_item_delete", { ...contentItemScope, ifMatch: "*" }],
    ];
    for (const [name, input] of invocations) {
      const tool = byName.get(name);
      if (!tool) {
        throw new Error(`${name} tool missing`);
      }
      const result = await tool.handler(input);
      expect(result.isError).toBeUndefined();
      expect(result.content).toHaveLength(1);
    }
    expect(calls).toHaveLength(invocations.length);
    expect(calls.map((call) => call.method)).toEqual([
      "GET",
      "GET",
      "PUT",
      "DELETE",
      "GET",
      "HEAD",
      "GET",
      "PUT",
      "DELETE",
    ]);
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad request" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("content_type_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("content_type_get", contentTypeScope);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
