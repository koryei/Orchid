import { describe, expect, test } from "bun:test";
import {
  API_VERSION,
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

const SERVICE = "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1";
const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const PARAMS = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };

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
      body: typeof init?.body === "string" ? init.body : null,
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
  test("covers every OpenAPI operation with a non-empty operationId", () => {
    expect(SDK_ENDPOINTS).toHaveLength(9);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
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
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listContentTypes builds the ARM path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "page" }], count: 1 }));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.listContentTypes(PARAMS);
    expect(result.value).toEqual([{ name: "page" }]);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${SERVICE}/contentTypes`);
    expect(url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getContentType encodes path parameters and honours apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "c-page", properties: { name: "page" } }));
    const client = createClient({ fetch });
    const result = await client.getContentType({ ...PARAMS, contentTypeId: "c page", apiVersion: "2021-01-01" });
    expect(result.name).toBe("c-page");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE}/contentTypes/c%20page`);
    expect(url.searchParams.get("api-version")).toBe("2021-01-01");
  });

  test("createOrUpdateContentType PUTs a JSON body with If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "c-page" }, 201, { ETag: "etag-1" }));
    const client = new OrchidClient({ fetch });
    const body = { properties: { name: "page", description: "custom" } };
    const result = await client.createOrUpdateContentType(
      { ...PARAMS, contentTypeId: "c-page", ifMatch: "etag-0" },
      body
    );
    expect(result.name).toBe("c-page");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-0");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("deleteContentType sends a required If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.deleteContentType({ ...PARAMS, contentTypeId: "c-page", ifMatch: "etag-1" });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
  });

  test("listContentItems targets the nested collection", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "item-1" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listContentItems({ ...PARAMS, contentTypeId: "c-page" });
    expect(result.value).toEqual([{ name: "item-1" }]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVICE}/contentTypes/c-page/contentItems`);
  });

  test("getContentItemEntityTag performs HEAD and returns the ETag", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "etag-item" } }));
    const client = new OrchidClient({ fetch });
    const tag = await client.getContentItemEntityTag({ ...PARAMS, contentTypeId: "c-page", contentItemId: "item-1" });
    expect(tag).toEqual({ etag: "etag-item" });
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVICE}/contentTypes/c-page/contentItems/item-1`);
  });

  test("getContentItem and createOrUpdateContentItem round-trip JSON", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ name: "item-1", properties: { title: "Home" } }) : json({ name: "item-1" }, 200, { ETag: "e2" })
    );
    const client = new OrchidClient({ fetch });
    const params = { ...PARAMS, contentTypeId: "c-page", contentItemId: "item-1" };
    const item = await client.getContentItem(params);
    expect(item.properties?.title).toBe("Home");
    const updated = await client.createOrUpdateContentItem(params, { properties: { title: "Home 2" } });
    expect(updated.name).toBe("item-1");
    expect(calls[1]?.method).toBe("PUT");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ properties: { title: "Home 2" } });
  });

  test("deleteContentItem resolves for 200 responses", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.deleteContentItem({ ...PARAMS, contentTypeId: "c-page", contentItemId: "item-1", ifMatch: "e2" })
    ).resolves.toBeUndefined();
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listContentTypes(PARAMS)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listContentTypes(PARAMS).catch((err: unknown) => err);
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
    await expect(client.getContentType({ ...PARAMS, contentTypeId: "c-page" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listContentTypes(PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listContentTypes(PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const protocolClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => protocolClient.buildUrl("/contentTypes")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.listContentTypes(PARAMS)).rejects.toThrow("Invalid CRLF sequence");
    const tokenClient = new OrchidClient({ fetch, accessToken: "bad\r\nToken" });
    await expect(tokenClient.listContentTypes(PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects missing path parameters", async () => {
    const client = new OrchidClient();
    await expect(
      client.getContentType({ subscriptionId: "s", resourceGroupName: "r", serviceName: "n", contentTypeId: "" })
    ).rejects.toThrow("Missing path parameter: contentTypeId");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(9);
    expect(MCP_TOOLS.map((t) => `${t.method} ${t.path}`)).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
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
    const result = await tool.handler(PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"page\"}]}");
  });

  test("content_item_get_entity_tag handler returns the ETag payload", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "etag-x" } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("content_item_get_entity_tag", {
      ...PARAMS,
      contentTypeId: "c-page",
      contentItemId: "item-1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"etag\":\"etag-x\"}");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("content_type_get", { subscriptionId: "sub-1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("content_type_get", { ...PARAMS, contentTypeId: "c-page" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("write and delete tools mutate through the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "item-1" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const written = await server.callTool("content_item_create_or_update", {
      ...PARAMS,
      contentTypeId: "c-page",
      contentItemId: "item-1",
      body: { properties: { title: "Home" } },
    });
    expect(written.isError).toBeUndefined();
    const deletedItem = await server.callTool("content_item_delete", {
      ...PARAMS,
      contentTypeId: "c-page",
      contentItemId: "item-1",
      ifMatch: "e1",
    });
    expect(deletedItem.isError).toBeUndefined();
    const deletedType = await server.callTool("content_type_delete", {
      ...PARAMS,
      contentTypeId: "c-page",
      ifMatch: "e1",
    });
    expect(deletedType.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE", "DELETE"]);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });
});
