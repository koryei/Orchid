import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  RESOURCE_GROUP,
  SERVICE_NAME,
  SUB_ID,
  TAG,
  TAG_ID,
  TAG_LIST,
  TAG_PATH,
  TAGS_PATH,
  TAGS_TEMPLATE,
  TAG_TEMPLATE,
} from "./fixtures";

interface Recorded {
  url: URL;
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
      url,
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

const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

const TAG_PARAMS = { ...SERVICE_PARAMS, tagId: TAG_ID } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${TAGS_TEMPLATE}`,
      `HEAD ${TAG_TEMPLATE}`,
      `GET ${TAG_TEMPLATE}`,
      `PUT ${TAG_TEMPLATE}`,
      `PATCH ${TAG_TEMPLATE}`,
      `DELETE ${TAG_TEMPLATE}`,
    ]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("tagListByService sends OData query options with api-version and auth", async () => {
    const { fetch, calls } = mockFetch(() => json(TAG_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.tagListByService({
      ...SERVICE_PARAMS,
      $filter: "startswith(name,'tag')",
      top: 10,
      skip: 5,
      scope: "apis",
    });
    expect(result).toEqual(TAG_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(TAGS_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2021-12-01-preview");
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("startswith(name,'tag')");
    expect(calls[0]?.url.searchParams.get("$top")).toBe("10");
    expect(calls[0]?.url.searchParams.get("$skip")).toBe("5");
    expect(calls[0]?.url.searchParams.get("scope")).toBe("apis");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("tagListByService omits absent query options", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.tagListByService(SERVICE_PARAMS);
    expect(calls[0]?.url.searchParams.has("$filter")).toBe(false);
    expect(calls[0]?.url.searchParams.has("$top")).toBe(false);
    expect(calls[0]?.url.searchParams.has("scope")).toBe(false);
  });

  test("tagGetEntityState reads the ETag header of a HEAD response", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: "W/\"etag-1\"" } })
    );
    const client = new OrchidClient({ fetch });
    const state = await client.tagGetEntityState(TAG_PARAMS);
    expect(state).toEqual({ etag: "W/\"etag-1\"" });
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url.pathname).toBe(TAG_PATH);
  });

  test("tagGet returns the tag contract", async () => {
    const { fetch, calls } = mockFetch(() => json(TAG));
    const client = new OrchidClient({ fetch });
    const tag = await client.tagGet(TAG_PARAMS);
    expect(tag.properties?.displayName).toBe("Production");
    expect(calls[0]?.url.pathname).toBe(TAG_PATH);
  });

  test("tagCreateOrUpdate serializes the payload and forwards If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json(TAG, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.tagCreateOrUpdate(
      TAG_PARAMS,
      { properties: { displayName: "Production" } },
      { ifMatch: "*" }
    );
    expect(created.name).toBe(TAG_ID);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { displayName: "Production" } });
  });

  test("tagUpdate and tagDelete propagate the required If-Match header", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(TAG) : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    const updated = await client.tagUpdate(
      TAG_PARAMS,
      { properties: { displayName: "Production" } },
      { ifMatch: "etag-2" }
    );
    expect(updated.name).toBe(TAG_ID);
    const deleted = await client.tagDelete(TAG_PARAMS, { ifMatch: "etag-2" });
    expect(deleted).toEqual({ status: 200, removed: true });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[1]?.method).toBe("DELETE");
    expect(calls[1]?.headers.get("If-Match")).toBe("etag-2");
  });

  test("tagDelete reports a 204 entity already removed", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.tagDelete(TAG_PARAMS, { ifMatch: "etag-3" })).resolves.toEqual({
      status: 204,
      removed: false,
    });
  });

  test("interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(TAG));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    await client.tagGet({ ...SERVICE_PARAMS, resourceGroupName: "rg name", tagId: "tag%1" });
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/rg%20name/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/tags/tag%251`
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" })
        : json(TAG_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.tagListByService(SERVICE_PARAMS)).resolves.toEqual(TAG_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.tagGet(TAG_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.tagGet(TAG_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.tagGet(TAG_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("resolves lazy access tokens on every call", async () => {
    const { fetch, calls } = mockFetch(() => json(TAG));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.tagGet(TAG_PARAMS);
    await client.tagGet(TAG_PARAMS);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("blocks path traversal and CRLF injection", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json(TAG)).fetch });
    expect(() => client.buildUrl(TAG_TEMPLATE, { ...SERVICE_PARAMS, tagId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    await expect(client.tagGet({ ...SERVICE_PARAMS, tagId: "bad\r\nInjected: 1" })).rejects.toThrow(
      "Unsafe path parameter"
    );
  });

  test("rejects a missing path parameter and non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(TAG_TEMPLATE, {})).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient();
    expect(() => httpClient.buildUrl(TAG_TEMPLATE, {})).toThrow("Missing required path parameter");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.tagGet(TAG_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${TAGS_TEMPLATE}`,
      `HEAD ${TAG_TEMPLATE}`,
      `GET ${TAG_TEMPLATE}`,
      `PUT ${TAG_TEMPLATE}`,
      `PATCH ${TAG_TEMPLATE}`,
      `DELETE ${TAG_TEMPLATE}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tag_list_by_service handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(TAG_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "tag_list_by_service");
    if (!tool) {
      throw new Error("tag_list_by_service tool missing");
    }
    const result = await tool.handler({ ...SERVICE_PARAMS, top: 2 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(TAG_LIST));
    expect(calls[0]?.url.searchParams.get("$top")).toBe("2");
  });

  test("tag_create_or_update handler validates input and forwards If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json(TAG, 200));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("tag_create_or_update", { ...TAG_PARAMS, displayName: "" });
    expect(invalid.isError).toBe(true);
    const success = await server.callTool("tag_create_or_update", {
      ...TAG_PARAMS,
      displayName: "Production",
      ifMatch: "etag-9",
    });
    expect(success.isError).toBeUndefined();
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-9");
  });

  test("tag_get handler reports HTTP failures with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("tag_get", TAG_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("tag_delete handler requires an If-Match entity state", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("tag_delete", TAG_PARAMS);
    expect(invalid.isError).toBe(true);
    const success = await server.callTool("tag_delete", { ...TAG_PARAMS, ifMatch: "etag-1" });
    expect(success.content[0]?.text).toBe(JSON.stringify({ status: 200, removed: true }));
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe(
      "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-30"
    );
  });
});
