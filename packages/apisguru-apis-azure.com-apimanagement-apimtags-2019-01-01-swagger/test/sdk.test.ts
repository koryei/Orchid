import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type TagCollection,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const SUB = "subid";
const RG = "rg1";
const SERVICE = "apimService1";
const TAG_ID = "tagId1";
const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tags";
const ENTITY_PATH = `${COLLECTION_PATH}/{tagId}`;

const TAG_ENTITY = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}/tags/${TAG_ID}`,
  name: TAG_ID,
  type: "Microsoft.ApiManagement/service/tags",
  properties: { displayName: "tag1" },
};

const PAGE: TagCollection = {
  value: [TAG_ENTITY],
  nextLink: "https://management.azure.com/next",
};

const base = { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `GET ${COLLECTION_PATH}`,
      `DELETE ${ENTITY_PATH}`,
      `GET ${ENTITY_PATH}`,
      `HEAD ${ENTITY_PATH}`,
      `PATCH ${ENTITY_PATH}`,
      `PUT ${ENTITY_PATH}`,
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "Tag_ListByService",
      "Tag_Delete",
      "Tag_Get",
      "Tag_GetEntityState",
      "Tag_Update",
      "Tag_CreateOrUpdate",
    ]);
  });
});

describe("OrchidClient", () => {
  test("listTags hits the tags collection with api-version and auth", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.listTags(base);
    expect(result.value?.[0]?.properties?.displayName).toBe("tag1");
    expect(result.nextLink).toBe("https://management.azure.com/next");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}/tags`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listTags forwards OData filter, paging and scope", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listTags({ ...base, filter: "name eq 'tag1'", top: 10, skip: 5, scope: "apis" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("name eq 'tag1'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("scope")).toBe("apis");
  });

  test("getTag returns the entity with its ETag", async () => {
    const { fetch, calls } = mockFetch(() => json(TAG_ENTITY, 200, { ETag: '"etag-1"' }));
    const client = new OrchidClient({ fetch });
    const result = await client.getTag({ ...base, tagId: TAG_ID });
    expect(result.etag).toBe('"etag-1"');
    expect(result.value.name).toBe(TAG_ID);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith(`/tags/${TAG_ID}`)).toBe(true);
  });

  test("getTagEntityState issues a HEAD request", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: '"etag-head"' } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.getTagEntityState({ ...base, tagId: TAG_ID });
    expect(result.etag).toBe('"etag-head"');
    expect(result.value).toBeUndefined();
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("createOrUpdateTag sends the JSON body and If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json(TAG_ENTITY, 201, { ETag: '"created"' }));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateTag({
      ...base,
      tagId: TAG_ID,
      ifMatch: "*",
      parameters: { properties: { displayName: "tag1" } },
    });
    expect(result.etag).toBe('"created"');
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { displayName: "tag1" } });
  });

  test("updateTag issues a PATCH and resolves on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.updateTag({
      ...base,
      tagId: TAG_ID,
      ifMatch: "*",
      parameters: { properties: { displayName: "renamed" } },
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("deleteTag issues a DELETE with If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.deleteTag({ ...base, tagId: TAG_ID, ifMatch: "*" });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("honours a per-call api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.listTags(base, { apiVersion: "2020-06-01-preview" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2020-06-01-preview");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(PAGE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listTags(base);
    expect(result).toEqual(PAGE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listTags(base).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listTags(base)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listTags(base)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal in path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.listTags({ ...base, resourceGroupName: "../other" })).rejects.toThrow(
      "Invalid resourceGroupName"
    );
  });

  test("rejects service names violating the OpenAPI pattern", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.listTags({ ...base, serviceName: "-bad-" })).rejects.toThrow(
      "Invalid serviceName"
    );
  });

  test("rejects tag identifiers violating the OpenAPI pattern", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getTag({ ...base, tagId: "bad#id" })).rejects.toThrow("Invalid tagId");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(client.listTags(base)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listTags(base, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "tag_list_by_service");
    if (!tool) {
      throw new Error("tag_list_by_service tool missing");
    }
    const result = await tool.handler({ ...base, top: 1 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("1");
  });

  test("get tool handler returns the entity payload", async () => {
    const { fetch } = mockFetch(() => json(TAG_ENTITY, 200, { ETag: '"e"' }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("tag_get", { ...base, tagId: TAG_ID });
    expect(result.isError).toBeUndefined();
    const payload = JSON.parse(result.content[0]?.text ?? "{}");
    expect(payload.etag).toBe('"e"');
    expect(payload.value.name).toBe(TAG_ID);
  });

  test("create tool handler serializes the created entity", async () => {
    const { fetch, calls } = mockFetch(() => json(TAG_ENTITY, 201, { ETag: '"new"' }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("tag_create_or_update", {
      ...base,
      tagId: TAG_ID,
      parameters: { properties: { displayName: "tag1" } },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").etag).toBe('"new"');
    expect(calls[0]?.method).toBe("PUT");
  });

  test("update and delete tool handlers report success", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const updated = await server.callTool("tag_update", {
      ...base,
      tagId: TAG_ID,
      ifMatch: "*",
      parameters: { properties: { displayName: "renamed" } },
    });
    const deleted = await server.callTool("tag_delete", { ...base, tagId: TAG_ID, ifMatch: "*" });
    expect(updated.isError).toBeUndefined();
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("head tool handler reaches the entity state endpoint", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: '"state"' } })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("tag_get_entity_state", { ...base, tagId: TAG_ID });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("HEAD");
    expect(JSON.parse(result.content[0]?.text ?? "{}").etag).toBe('"state"');
  });

  test("handler validates input against the strict schema", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(PAGE)).fetch }));
    const invalid = await server.callTool("tag_list_by_service", {
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(invalid.isError).toBe(true);
  });

  test("handler reports HTTP failures with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("tag_get", { ...base, tagId: TAG_ID });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
