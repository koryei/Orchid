import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  VERSION_SET_COLLECTION_PATH,
  VERSION_SET_ITEM_PATH,
  createClient,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import type { FetchLike } from "../src/client";

const BASE = "https://management.azure.com";
const SUB = "subid";
const RG = "rg1";
const SERVICE = "apimService1";
const VS = "vs1";

const scope = { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE };

interface Captured {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(payload === undefined ? null : JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function mockFetch(
  responder: (request: Captured, attempt: number) => Response
): { fetch: FetchLike; calls: Captured[] } {
  const calls: Captured[] = [];
  const fetchImpl: FetchLike = async (input: URL, init?: RequestInit): Promise<Response> => {
    const request: Captured = {
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(request);
    return responder(request, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function testClient(
  fetchImpl: FetchLike,
  overrides: { maxRetries?: number; token?: string } = {}
): OrchidClient {
  return new OrchidClient({
    fetch: fetchImpl,
    baseDelayMs: 1,
    ...overrides,
  });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(6);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(6);
    expect(keys).toContain(`GET ${VERSION_SET_COLLECTION_PATH}`);
    expect(keys).toContain(`DELETE ${VERSION_SET_ITEM_PATH}`);
    expect(keys).toContain(`GET ${VERSION_SET_ITEM_PATH}`);
    expect(keys).toContain(`HEAD ${VERSION_SET_ITEM_PATH}`);
    expect(keys).toContain(`PATCH ${VERSION_SET_ITEM_PATH}`);
    expect(keys).toContain(`PUT ${VERSION_SET_ITEM_PATH}`);
  });

  test("builds encoded, same-origin URLs and rejects missing parameters", () => {
    const client = createClient();
    const url = client.buildUrl(
      VERSION_SET_ITEM_PATH,
      { ...scope, versionSetId: "a/b" },
      { "api-version": "v" }
    );
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toContain("/apiVersionSets/a%2Fb");
    expect(url.searchParams.get("api-version")).toBe("v");
    expect(() => client.buildUrl(VERSION_SET_ITEM_PATH, { ...scope })).toThrow();
  });
});

describe("SDK operations", () => {
  test("listByService sends GET with filter and paging query", async () => {
    const { fetch, calls } = mockFetch(() =>
      jsonResponse(200, { value: [{ name: "vs1" }], nextLink: "" })
    );
    const client = testClient(fetch, { token: "tok" });
    const result = await client.listByService({ ...scope, filter: "id eq 'x'", top: 5, skip: 2 });
    expect(result.value?.[0]?.name).toBe("vs1");
    const call = calls[0];
    expect(call).toBeDefined();
    if (!call) return;
    expect(call.method).toBe("GET");
    const expectedPath = VERSION_SET_COLLECTION_PATH.replace(/\{[^}]+\}/g, (placeholder) =>
      placeholder === "{subscriptionId}" ? SUB : placeholder === "{resourceGroupName}" ? RG : SERVICE
    );
    expect(call.url.pathname).toBe(expectedPath);
    expect(call.url.searchParams.get("$filter")).toBe("id eq 'x'");
    expect(call.url.searchParams.get("$top")).toBe("5");
    expect(call.url.searchParams.get("$skip")).toBe("2");
    expect(call.url.searchParams.get("api-version")).toBe("2021-01-01-preview");
    expect(call.headers.get("Authorization")).toBe("Bearer tok");
  });

  test("get returns the contract and HEAD surfaces the ETag", async () => {
    const contract = { name: VS, properties: { displayName: "set", versioningScheme: "Segment" } };
    const { fetch, calls } = mockFetch((request) =>
      request.method === "HEAD"
        ? new Response(null, { status: 200, headers: { ETag: '"abc"' } })
        : jsonResponse(200, contract, { ETag: '"abc"' })
    );
    const client = testClient(fetch);
    const entity = await client.get({ ...scope, versionSetId: VS });
    expect(entity.name).toBe(VS);
    const tag = await client.getEntityTag({ ...scope, versionSetId: VS });
    expect(tag).toEqual({ etag: '"abc"', status: 200 });
    expect(calls.map((call) => call.method)).toEqual(["GET", "HEAD"]);
  });

  test("createOrUpdate PUTs a JSON body with an optional If-Match", async () => {
    const body = { properties: { displayName: "set", versioningScheme: "Query" as const } };
    const { fetch, calls } = mockFetch(() => jsonResponse(201, { name: VS }));
    const client = testClient(fetch);
    const created = await client.createOrUpdate({ ...scope, versionSetId: VS, body, ifMatch: "*" });
    expect(created.name).toBe(VS);
    const call = calls[0];
    expect(call).toBeDefined();
    if (!call) return;
    expect(call.method).toBe("PUT");
    expect(call.headers.get("If-Match")).toBe("*");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual(body);
  });

  test("update PATCHes and delete DELETEs with If-Match", async () => {
    const { fetch, calls } = mockFetch((request) =>
      request.method === "DELETE"
        ? new Response(null, { status: 204 })
        : jsonResponse(200, { name: VS })
    );
    const client = testClient(fetch);
    const updated = await client.update({
      ...scope,
      versionSetId: VS,
      ifMatch: "etag",
      body: { properties: { displayName: "n" } },
    });
    expect(updated.name).toBe(VS);
    await client.delete({ ...scope, versionSetId: VS, ifMatch: "*" });
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(calls[0]?.headers.get("If-Match")).toBe("etag");
    expect(calls[1]?.headers.get("If-Match")).toBe("*");
  });

  test("retries 429 honoring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_request, attempt) =>
      attempt === 1
        ? jsonResponse(429, { error: { code: "TooManyRequests" } }, { "Retry-After": "0" })
        : jsonResponse(200, { value: [] })
    );
    const client = testClient(fetch, { maxRetries: 2 });
    const result = await client.listByService(scope);
    expect(result.value).toEqual([]);
    expect(calls.length).toBe(2);
  });

  test("throws ApiError with status and body on non-retryable failures", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(404, { error: { code: "NotFound" } }));
    const client = testClient(fetch, { maxRetries: 0 });
    const error = await client.get({ ...scope, versionSetId: VS }).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect((error as ApiError).body).toEqual({ error: { code: "NotFound" } });
    expect(calls.length).toBe(1);
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => jsonResponse(200, {}));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" } });
    const error = await client.get({ ...scope, versionSetId: VS }).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("CRLF");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        if (signal?.aborted === true) {
          reject(new Error("aborted"));
          return;
        }
        signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = testClient(fetchImpl, { maxRetries: 0 });
    const pending = client.get({ ...scope, versionSetId: VS }, { signal: controller.signal });
    controller.abort();
    const error = await pending.catch((caught: unknown) => caught);
    expect((error as Error).message).toContain("aborted");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per OpenAPI operation with strict schemas", () => {
    expect(MCP_TOOLS.length).toBe(6);
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.handler).toBe("function");
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(entry.description.length).toBeGreaterThan(0);
    }
    const keys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
  });

  test("handlers execute against the SDK client", async () => {
    const { fetch, calls } = mockFetch((request) =>
      request.method === "HEAD"
        ? new Response(null, { status: 200, headers: { ETag: '"t"' } })
        : request.method === "GET"
          ? jsonResponse(200, { value: [], nextLink: "" })
          : jsonResponse(200, { name: VS })
    );
    const tools = createMcpTools(testClient(fetch));
    const list = tools.find((entry) => entry.name === "list_api_version_sets");
    const tag = tools.find((entry) => entry.name === "get_api_version_set_entity_tag");
    expect(list).toBeDefined();
    expect(tag).toBeDefined();
    const listResult = await list?.handler(scope);
    expect(listResult?.isError).toBeUndefined();
    expect(listResult?.content[0]?.text).toContain("nextLink");
    const tagResult = await tag?.handler({ ...scope, versionSetId: VS });
    expect(tagResult?.content[0]?.text).toContain('\\"t\\"');
    expect(calls.length).toBe(2);
  });

  test("create, update and delete handlers reach the network with validated input", async () => {
    const { fetch, calls } = mockFetch((request) =>
      request.method === "DELETE" ? new Response(null, { status: 200 }) : jsonResponse(200, { name: VS })
    );
    const server = createMcpServer(testClient(fetch));
    const created = await server.callTool("create_or_update_api_version_set", {
      ...scope,
      versionSetId: VS,
      body: { properties: { displayName: "set", versioningScheme: "Header" } },
    });
    expect(created.isError).toBeUndefined();
    const updated = await server.callTool("update_api_version_set", {
      ...scope,
      versionSetId: VS,
      ifMatch: "*",
      body: { properties: { displayName: "renamed" } },
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("delete_api_version_set", {
      ...scope,
      versionSetId: VS,
      ifMatch: "*",
    });
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("rejects invalid input without calling the network", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(200, {}));
    const server = createMcpServer(testClient(fetch));
    const result = await server.callTool("get_api_version_set", { ...scope, versionSetId: "" });
    expect(result.isError).toBe(true);
    expect(calls.length).toBe(0);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools().length).toBe(6);
  });

  test("reports transport failures as tool errors", async () => {
    const { fetch } = mockFetch(() => jsonResponse(500, { error: { code: "Internal" } }));
    const tools = createMcpTools(testClient(fetch, { maxRetries: 0 }));
    const get = tools.find((entry) => entry.name === "get_api_version_set");
    const result = await get?.handler({ ...scope, versionSetId: VS });
    expect(result?.isError).toBe(true);
    expect(result?.content[0]?.text).toContain("500");
  });
});
