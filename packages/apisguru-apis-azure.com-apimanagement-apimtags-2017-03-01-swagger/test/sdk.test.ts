import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementTagsClient,
  SDK_ENDPOINTS,
  TAG_PATH,
  TAGS_PATH,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  MCP_TOOLS,
  TagCreateOrUpdateInput,
  TagListByServiceInput,
  TagUpdateInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  headers: Headers;
}

const SERVICE_SCOPE = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  serviceName: "apimService1",
};

const TAG = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/tags/tagId1",
  name: "tagId1",
  properties: { displayName: "tag1" },
  type: "Microsoft.ApiManagement/service/tags",
};

const TAG_COLLECTION = { nextLink: "", value: [TAG] };

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      headers: new Headers(init?.headers),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 27 tag operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(27);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has(`GET ${TAGS_PATH}`)).toBe(true);
    expect(keys.has(`PUT ${TAG_PATH}`)).toBe(true);
    expect(keys.has(`PATCH ${TAG_PATH}`)).toBe(true);
    expect(keys.has(`HEAD ${TAG_PATH}`)).toBe(true);
    expect(keys.has(`DELETE ${TAG_PATH}`)).toBe(true);
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.operationId.length).toBeGreaterThan(0);
    }
    expect(findTool("apim_tag_list_by_service")?.path).toBe(TAGS_PATH);
    expect(findTool("missing_tool")).toBeUndefined();
  });

  test("every spec operationId is represented exactly once", () => {
    const ids = SDK_ENDPOINTS.map((entry) => entry.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain("Tag_ListByOperation");
    expect(ids).toContain("Operation_ListByTags");
    expect(ids).toContain("TagDescription_CreateOrUpdate");
    expect(ids).toContain("Tag_CreateOrUpdate");
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(buildPath(TAG_PATH, { ...SERVICE_SCOPE, tagId: "tag1" })).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/tags/tag1"
    );
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath(TAGS_PATH, { subscriptionId: "s" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("sanitizePathParam blocks traversal, CRLF and encoded dots", () => {
    expect(sanitizePathParam("tag1")).toBe("tag1");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("ApiManagementTagsClient", () => {
  test("tagListByService calls the collection endpoint with api-version and paging", async () => {
    const mock = makeFetch([jsonResponse(TAG_COLLECTION)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.tagListByService({ ...SERVICE_SCOPE, $top: 10, $skip: 0 });

    expect(result.data.value?.[0]?.name).toBe("tagId1");
    expect(result.status).toBe(200);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://azure.local");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/tags"
    );
    expect(url.searchParams.get("api-version")).toBe("2017-03-01");
    expect(url.searchParams.get("$top")).toBe("10");
  });

  test("tagListByService rejects an invalid $top before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(TAG_COLLECTION)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.tagListByService({ ...SERVICE_SCOPE, $top: 0 })).rejects.toThrow(
      "$top must be an integer >= 1"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("tagCreateOrUpdate PUTs the JSON body", async () => {
    const mock = makeFetch([jsonResponse(TAG, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const body = { displayName: "tag1" };
    const result = await client.tagCreateOrUpdate({ ...SERVICE_SCOPE, tagId: "tagId1", body });

    expect(result.status).toBe(201);
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.body).toBe(JSON.stringify({ properties: body }));
    expect(call?.headers.get("Content-Type")).toBe("application/json");
  });

  test("tagCreateOrUpdate rejects a missing body", async () => {
    const mock = makeFetch([jsonResponse(TAG)]);
    const client = createClient({ fetch: mock.fetch });
    const params = { ...SERVICE_SCOPE, tagId: "tagId1" } as unknown as Parameters<
      typeof client.tagCreateOrUpdate
    >[0];

    await expect(client.tagCreateOrUpdate(params)).rejects.toThrow("body is required");
    expect(mock.calls.length).toBe(0);
  });

  test("tagUpdate PATCHes with the required If-Match header", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.tagUpdate({
      ...SERVICE_SCOPE,
      tagId: "tagId1",
      ifMatch: "*",
      body: { displayName: "renamed" },
    });

    const call = mock.calls[0];
    expect(call?.method).toBe("PATCH");
    expect(call?.headers.get("If-Match")).toBe("*");
    expect(call?.body).toBe(JSON.stringify({ properties: { displayName: "renamed" } }));
  });

  test("tagUpdate rejects a missing If-Match header", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    const params = {
      ...SERVICE_SCOPE,
      tagId: "tagId1",
      body: { displayName: "renamed" },
    } as unknown as Parameters<typeof client.tagUpdate>[0];

    await expect(client.tagUpdate(params)).rejects.toThrow("ifMatch is required");
    expect(mock.calls.length).toBe(0);
  });

  test("tagGet returns the tag contract and exposes the ETag", async () => {
    const mock = makeFetch([jsonResponse(TAG, 200, { ETag: "AAAAAAAAB9E=" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.tagGet({ ...SERVICE_SCOPE, tagId: "tagId1" });

    expect(result.data.properties?.displayName).toBe("tag1");
    expect(result.etag).toBe("AAAAAAAAB9E=");
  });

  test("tagGetEntityState issues a HEAD request", async () => {
    const mock = makeFetch([emptyResponse(200, { ETag: "etag-1" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.tagGetEntityState({ ...SERVICE_SCOPE, tagId: "tagId1" });

    expect(mock.calls[0]?.method).toBe("HEAD");
    expect(result.etag).toBe("etag-1");
  });

  test("tagDelete issues a DELETE with If-Match", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.tagDelete({ ...SERVICE_SCOPE, tagId: "tagId1", ifMatch: "*" });

    expect(result.status).toBe(204);
    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(mock.calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("tagDetachFromApi issues a DELETE on the api tag path", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.tagDetachFromApi({
      ...SERVICE_SCOPE,
      apiId: "api1",
      tagId: "tag1",
      ifMatch: "*",
    });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/apis/api1/tags/tag1"
    );
  });

  test("operationListByTags accepts an OData filter", async () => {
    const mock = makeFetch([jsonResponse({ nextLink: "", value: [] })]);
    const client = createClient({ fetch: mock.fetch });
    await client.operationListByTags({
      ...SERVICE_SCOPE,
      apiId: "api1",
      $filter: "name eq 'tag1'",
    });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/apis/api1/operationsByTags")).toBe(true);
    expect(url.searchParams.get("$filter")).toBe("name eq 'tag1'");
  });

  test("tagDescriptionCreateOrUpdate PUTs the description body", async () => {
    const mock = makeFetch([jsonResponse({ properties: { displayName: "tag1" } }, 201)]);
    const client = createClient({ fetch: mock.fetch });
    await client.tagDescriptionCreateOrUpdate({
      ...SERVICE_SCOPE,
      apiId: "api1",
      tagId: "tag1",
      body: { displayName: "tag1", externalDocsUrl: "http://example.test" },
    });

    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toBe(
      JSON.stringify({
        properties: { displayName: "tag1", externalDocsUrl: "http://example.test" },
      })
    );
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(TAG_COLLECTION),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.tagListByService(SERVICE_SCOPE);

    expect(result.data.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.tagGet({ ...SERVICE_SCOPE, tagId: "tagId1" })).rejects.toBeInstanceOf(
      ApiError
    );
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 400 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "bad request" }, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.tagGet({ ...SERVICE_SCOPE, tagId: "tagId1" })).rejects.toBeInstanceOf(
      ApiError
    );
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.tagListByService(SERVICE_SCOPE)).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty path parameter before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.tagGet({ ...SERVICE_SCOPE, tagId: "" })
    ).rejects.toThrow("Missing required path parameter: tagId");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.tagListByService(SERVICE_SCOPE)).rejects.toThrow(
      "Invalid CRLF sequence in x-test header value"
    );
  });

  test("rejects a CRLF If-Match header value", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.tagDelete({ ...SERVICE_SCOPE, tagId: "tagId1", ifMatch: "a\r\nb" })
    ).rejects.toThrow("Invalid CRLF sequence in If-Match header value");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.tagListByService(SERVICE_SCOPE)).rejects.toThrow(
      "Unsupported protocol"
    );
  });

  test("honours a custom baseUrl", async () => {
    const mock = makeFetch([jsonResponse(TAG_COLLECTION)]);
    const client = new ApiManagementTagsClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.tagListByService(SERVICE_SCOPE);

    expect(mock.calls[0]?.url).toStartWith("https://example.test/subscriptions/subid");
  });
});

describe("MCP tool handlers", () => {
  test("apim_tag_list_by_service handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(TAG_COLLECTION)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "apim_tag_list_by_service");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse(SERVICE_SCOPE);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
  });

  test("apim_tag_create_or_update handler sends the tag body", async () => {
    const mock = makeFetch([jsonResponse(TAG, 201)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "apim_tag_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    await entry.handler({ ...SERVICE_SCOPE, tagId: "tagId1", body: { displayName: "tag1" } });
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ properties: { displayName: "tag1" } }));
  });

  test("apim_tag_delete handler returns a deletion summary", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "apim_tag_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ ...SERVICE_SCOPE, tagId: "tagId1", ifMatch: "*" });
    expect(result).toEqual({ status: 204, deleted: true });
  });

  test("apim_tag_get_entity_state handler returns the ETag", async () => {
    const mock = makeFetch([emptyResponse(200, { ETag: "etag-9" })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "apim_tag_get_entity_state");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ ...SERVICE_SCOPE, tagId: "tagId1" });
    expect(result).toEqual({ status: 200, etag: "etag-9" });
  });

  test("apim_tag_description_get handler returns the description contract", async () => {
    const description = { properties: { displayName: "tag1", description: "demo" } };
    const mock = makeFetch([jsonResponse(description)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "apim_tag_description_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ ...SERVICE_SCOPE, apiId: "api1", tagId: "tag1" });
    expect(result).toEqual({ status: 200, etag: null, data: description });
  });

  test("handlers reject inputs that fail the strict Zod schema", async () => {
    const mock = makeFetch([jsonResponse(TAG_COLLECTION)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "apim_tag_list_by_service");
    expect(entry).toBeDefined();
    if (!entry) return;

    await expect(entry.handler({ ...SERVICE_SCOPE, unexpected: true })).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });
});

describe("Zod schemas", () => {
  test("TagListByServiceInput rejects unknown properties", () => {
    expect(TagListByServiceInput.safeParse({ ...SERVICE_SCOPE, unexpected: true }).success).toBe(
      false
    );
  });

  test("TagListByServiceInput rejects an empty serviceName", () => {
    expect(TagListByServiceInput.safeParse({ ...SERVICE_SCOPE, serviceName: "" }).success).toBe(
      false
    );
  });

  test("TagCreateOrUpdateInput requires the body", () => {
    expect(TagCreateOrUpdateInput.safeParse({ ...SERVICE_SCOPE, tagId: "t" }).success).toBe(false);
    expect(
      TagCreateOrUpdateInput.safeParse({
        ...SERVICE_SCOPE,
        tagId: "t",
        body: { displayName: "tag1" },
      }).success
    ).toBe(true);
  });

  test("TagUpdateInput requires the If-Match value", () => {
    expect(
      TagUpdateInput.safeParse({
        ...SERVICE_SCOPE,
        tagId: "t",
        body: { displayName: "tag1" },
      }).success
    ).toBe(false);
    expect(
      TagUpdateInput.safeParse({
        ...SERVICE_SCOPE,
        tagId: "t",
        ifMatch: "*",
        body: { displayName: "tag1" },
      }).success
    ).toBe(true);
  });
});
