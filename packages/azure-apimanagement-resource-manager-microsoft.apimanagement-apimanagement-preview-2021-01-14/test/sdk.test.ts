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

const SERVICE_ROOT =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1";
const CONTENT_TYPE_PATH = `${SERVICE_ROOT}/contentTypes/ct-1`;
const CONTENT_ITEM_PATH = `${CONTENT_TYPE_PATH}/contentItems/ci-1`;

const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const CONTENT_TYPE_TEMPLATE = `${SERVICE_TEMPLATE}/contentTypes/{contentTypeId}`;
const CONTENT_ITEM_TEMPLATE = `${CONTENT_TYPE_TEMPLATE}/contentItems/{contentItemId}`;

const scope = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "svc-1" };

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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(9);
    expect(new Set(keys).size).toBe(9);
    expect(keys).toContain(`GET ${SERVICE_TEMPLATE}/contentTypes`);
    expect(keys).toContain(`GET ${CONTENT_TYPE_TEMPLATE}`);
    expect(keys).toContain(`PUT ${CONTENT_TYPE_TEMPLATE}`);
    expect(keys).toContain(`DELETE ${CONTENT_TYPE_TEMPLATE}`);
    expect(keys).toContain(`GET ${CONTENT_TYPE_TEMPLATE}/contentItems`);
    expect(keys).toContain(`HEAD ${CONTENT_ITEM_TEMPLATE}`);
    expect(keys).toContain(`GET ${CONTENT_ITEM_TEMPLATE}`);
    expect(keys).toContain(`PUT ${CONTENT_ITEM_TEMPLATE}`);
    expect(keys).toContain(`DELETE ${CONTENT_ITEM_TEMPLATE}`);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("contentTypeListByService builds the ARM URL with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "page" }], count: 1 }));
    const client = new OrchidClient({ fetch });
    const result = await client.contentTypeListByService(scope);
    expect(result.value).toEqual([{ name: "page" }]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${SERVICE_ROOT}/contentTypes`);
    expect(url.searchParams.get("api-version")).toBe("2021-01-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("contentTypeGet encodes path segments and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "ct 1" }, 200, { ETag: "\"abc\"" }));
    const client = createClient({ fetch, accessToken: "token-123" });
    const result = await client.contentTypeGet({ ...scope, contentTypeId: "ct 1" });
    expect(result.name).toBe("ct 1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE_ROOT}/contentTypes/ct%201`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("contentTypeCreateOrUpdate sends the JSON body and optional If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "c-page" }, 201, { ETag: "\"v1\"" }));
    const client = new OrchidClient({ fetch });
    const created = await client.contentTypeCreateOrUpdate(
      { ...scope, contentTypeId: "ct-1" },
      { properties: { description: "page" } },
      "\"v0\""
    );
    expect(created.name).toBe("c-page");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe("\"v0\"");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { description: "page" } });
  });

  test("contentTypeDelete requires an ETag and resolves undefined on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.contentTypeDelete({ ...scope, contentTypeId: "ct-1" }, "\"v2\"")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("\"v2\"");
  });

  test("contentItemListByService targets the nested contentItems collection", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "item" }], nextLink: "next" }));
    const client = new OrchidClient({ fetch });
    const page = await client.contentItemListByService({ ...scope, contentTypeId: "ct-1" });
    expect(page.nextLink).toBe("next");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${CONTENT_TYPE_PATH}/contentItems`);
  });

  test("contentItemGetEntityTag returns the ETag response header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "\"tag-9\"" } }));
    const client = new OrchidClient({ fetch });
    const etag = await client.contentItemGetEntityTag({ ...scope, contentTypeId: "ct-1", contentItemId: "ci-1" });
    expect(etag).toBe("\"tag-9\"");
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CONTENT_ITEM_PATH);
  });

  test("contentItemGet, createOrUpdate and delete round-trip", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) return json({ name: "ci-1" });
      if (call === 2) return json({ name: "ci-1", properties: { title: "t" } }, 200, { ETag: "\"e1\"" });
      return new Response(null, { status: 200 });
    });
    const client = new OrchidClient({ fetch });
    const params = { ...scope, contentTypeId: "ct-1", contentItemId: "ci-1" };
    expect((await client.contentItemGet(params)).name).toBe("ci-1");
    const updated = await client.contentItemCreateOrUpdate(params, { properties: { title: "t" } });
    expect(updated.properties).toEqual({ title: "t" });
    await client.contentItemDelete(params, "\"e1\"");
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "DELETE"]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.contentTypeListByService(scope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.contentTypeGet({ ...scope, contentTypeId: "ct-1" }).catch((err: unknown) => err);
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
    await expect(client.contentTypeListByService(scope)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.contentTypeListByService(scope)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.contentTypeListByService(scope, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs, missing path params and CRLF headers", async () => {
    const { fetch } = mockFetch(() => json({}));
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/contentTypes")).toThrow(
      "Unsupported protocol"
    );
    expect(() => OrchidClient.fillPath("/a/{b}", {})).toThrow("Missing required path parameter: b");
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" }, maxRetries: 0 });
    await expect(client.contentTypeListByService(scope)).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(9);
    expect(new Set(keys).size).toBe(9);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("content_type_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "page" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "content_type_list_by_service");
    if (!tool) {
      throw new Error("content_type_list_by_service tool missing");
    }
    const result = await tool.handler(scope);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"page\"}]}");
  });

  test("content_item_get_entity_tag handler surfaces the ETag", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "\"t\"" } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("content_item_get_entity_tag", {
      ...scope,
      contentTypeId: "ct-1",
      contentItemId: "ci-1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"etag\":\"\\\"t\\\"\"}");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("content_type_delete", { ...scope, contentTypeId: "ct-1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("content_type_get", { ...scope, contentTypeId: "ct-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });
});
