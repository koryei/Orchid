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

const SERVICE = {
  subscriptionId: "0000-sub",
  resourceGroupName: "rg-apim",
  serviceName: "apim-eastus",
};
const CONTENT_TYPE = { ...SERVICE, contentTypeId: "page" };
const CONTENT_ITEM = { ...CONTENT_TYPE, contentItemId: "welcome" };

const SERVICE_PATH =
  "/subscriptions/0000-sub/resourceGroups/rg-apim/providers/Microsoft.ApiManagement/service/apim-eastus";
const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `GET ${SERVICE_TEMPLATE}/contentTypes`,
      `GET ${SERVICE_TEMPLATE}/contentTypes/{contentTypeId}`,
      `PUT ${SERVICE_TEMPLATE}/contentTypes/{contentTypeId}`,
      `DELETE ${SERVICE_TEMPLATE}/contentTypes/{contentTypeId}`,
      `GET ${SERVICE_TEMPLATE}/contentTypes/{contentTypeId}/contentItems`,
      `HEAD ${SERVICE_TEMPLATE}/contentTypes/{contentTypeId}/contentItems/{contentItemId}`,
      `GET ${SERVICE_TEMPLATE}/contentTypes/{contentTypeId}/contentItems/{contentItemId}`,
      `PUT ${SERVICE_TEMPLATE}/contentTypes/{contentTypeId}/contentItems/{contentItemId}`,
      `DELETE ${SERVICE_TEMPLATE}/contentTypes/{contentTypeId}/contentItems/{contentItemId}`,
    ]);
    expect(new Set(keys).size).toBe(9);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("contentTypeListByService targets the collection path with api-version", async () => {
    const collection = { value: [{ id: "page" }], nextLink: "https://next" };
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = new OrchidClient({ fetch });
    const result = await client.contentTypeListByService(SERVICE);
    expect(result).toEqual(collection);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${SERVICE_PATH}/contentTypes`);
    expect(url.searchParams.get("api-version")).toBe("2021-04-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("contentTypeCreateOrUpdate sends a JSON body and honours a version override", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "page", name: "Page" }, 201));
    const client = createClient({ fetch, baseUrl: "https://management.azure.com/" });
    const created = await client.contentTypeCreateOrUpdate(
      { ...CONTENT_TYPE, apiVersion: "2021-04-01-preview" },
      { properties: { description: "Page" } }
    );
    expect(created).toEqual({ id: "page", name: "Page" });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PUT");
    expect(url.pathname).toBe(`${SERVICE_PATH}/contentTypes/page`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { description: "Page" } });
  });

  test("contentTypeDelete forwards If-Match and tolerates a 204 empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.contentTypeDelete(CONTENT_TYPE, '"etag-1"')).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-1"');
  });

  test("contentItemGetEntityTag issues a HEAD request to the item path", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: '"v1"' } })
    );
    const client = new OrchidClient({ fetch });
    await expect(client.contentItemGetEntityTag(CONTENT_ITEM)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${SERVICE_PATH}/contentTypes/page/contentItems/welcome`
    );
  });

  test("contentItemListByService and contentItemGet decode JSON payloads", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/contentItems")
        ? json({ value: [{ id: "welcome" }] })
        : json({ id: "welcome", properties: { title: "Welcome" } })
    );
    const client = new OrchidClient({ fetch });
    await expect(client.contentItemListByService(CONTENT_TYPE)).resolves.toEqual({
      value: [{ id: "welcome" }],
    });
    await expect(client.contentItemGet(CONTENT_ITEM)).resolves.toEqual({
      id: "welcome",
      properties: { title: "Welcome" },
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.contentTypeListByService(SERVICE)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.contentTypeGet(CONTENT_TYPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.contentTypeListByService(SERVICE)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.contentTypeListByService(SERVICE)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.contentTypeListByService(SERVICE, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and unsafe path parameters", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://management.azure.com" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    await expect(
      safe.contentTypeGet({ ...CONTENT_TYPE, contentTypeId: "../../secrets" })
    ).rejects.toThrow("Unsafe path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "x-ms-client": "ok\r\nInjected: 1" } });
    await expect(client.contentTypeListByService(SERVICE)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(MCP_TOOLS).toHaveLength(9);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("content_type_list_by_service handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ id: "page" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "content_type_list_by_service");
    if (!tool) {
      throw new Error("content_type_list_by_service tool missing");
    }
    const result = await tool.handler(SERVICE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"id":"page"}]}');
    expect(calls).toHaveLength(1);
  });

  test("content_item_get handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("content_item_get", { ...CONTENT_ITEM, contentTypeId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("content_item_get", CONTENT_ITEM);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("content_item_delete requires the If-Match precondition", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const missing = await server.callTool("content_item_delete", CONTENT_ITEM);
    expect(missing.isError).toBe(true);
    const ok = await server.callTool("content_item_delete", { ...CONTENT_ITEM, ifMatch: '"v2"' });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("204 No Content");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });
});
