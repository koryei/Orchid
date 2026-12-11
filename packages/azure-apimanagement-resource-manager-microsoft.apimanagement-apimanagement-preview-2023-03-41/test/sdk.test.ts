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

const IDS = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "rg-orchid",
  serviceName: "apim-orchid",
};

const VERSION_SET_ID = "vs-1";

const TEMPLATE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets";

const BASE_PATH = `/subscriptions/${IDS.subscriptionId}/resourceGroups/${IDS.resourceGroupName}/providers/Microsoft.ApiManagement/service/${IDS.serviceName}/apiVersionSets`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `GET ${TEMPLATE_PATH}`,
      `HEAD ${TEMPLATE_PATH}/{versionSetId}`,
      `GET ${TEMPLATE_PATH}/{versionSetId}`,
      `PUT ${TEMPLATE_PATH}/{versionSetId}`,
      `PATCH ${TEMPLATE_PATH}/{versionSetId}`,
      `DELETE ${TEMPLATE_PATH}/{versionSetId}`,
    ]);
    const operationIds = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(operationIds.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("listByService sends OData paging params and api-version", async () => {
    const payload = { value: [{ name: "vs-1" }], nextLink: "https://next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listByService({ ...IDS, filter: "name eq 'vs-1'", top: 10, skip: 5 });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(BASE_PATH);
    expect(url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(url.searchParams.get("$filter")).toBe("name eq 'vs-1'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getEntityTag performs HEAD and surfaces the ETag header", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: "\"W/etag-1\"" } })
    );
    const client = createClient({ fetch });
    const result = await client.getEntityTag({ ...IDS, versionSetId: VERSION_SET_ID });
    expect(result.status).toBe(200);
    expect(result.etag).toBe("\"W/etag-1\"");
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE_PATH}/${VERSION_SET_ID}`);
  });

  test("get decodes the version set contract", async () => {
    const contract = {
      id: `/apiVersionSets/${VERSION_SET_ID}`,
      name: VERSION_SET_ID,
      properties: { displayName: "v1", versioningScheme: "Segment" },
    };
    const { fetch, calls } = mockFetch(() => json(contract));
    const client = new OrchidClient({ fetch });
    await expect(client.get({ ...IDS, versionSetId: VERSION_SET_ID })).resolves.toEqual(contract);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdate PUTs the JSON body with an If-Match header", async () => {
    const body = { properties: { displayName: "v1", versioningScheme: "Segment" } };
    const { fetch, calls } = mockFetch(() => json({ name: VERSION_SET_ID }, 201));
    const client = new OrchidClient({ fetch, accessToken: "secret-token" });
    const result = await client.createOrUpdate({
      ...IDS,
      versionSetId: VERSION_SET_ID,
      body,
      ifMatch: "*",
    });
    expect(result).toEqual({ name: VERSION_SET_ID });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("update PATCHes and remove DELETEs both requiring If-Match", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "PATCH"
        ? json({ name: VERSION_SET_ID })
        : new Response(null, { status: 204, headers: { ETag: "\"e-2\"" } })
    );
    const client = new OrchidClient({ fetch });
    const updated = await client.update({
      ...IDS,
      versionSetId: VERSION_SET_ID,
      ifMatch: "\"e-1\"",
      body: { properties: { description: "updated" } },
    });
    expect(updated).toEqual({ name: VERSION_SET_ID });
    const deleted = await client.remove({ ...IDS, versionSetId: VERSION_SET_ID, ifMatch: "\"e-1\"" });
    expect(deleted.status).toBe(204);
    expect(deleted.etag).toBe("\"e-2\"");
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(calls[1]?.headers.get("If-Match")).toBe("\"e-1\"");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listByService(IDS)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listByService(IDS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.get({ ...IDS, versionSetId: VERSION_SET_ID })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listByService(IDS)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listByService(IDS, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-HTTP base URLs and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/apiVersionSets")).toThrow("Unsupported protocol");
    const injection = new OrchidClient({
      headers: { "X-Test": "a\r\nX-Evil: 1" },
      fetch: mockFetch(() => json({})).fetch,
    });
    await expect(injection.listByService(IDS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects path traversal segments in resource identifiers", () => {
    const client = new OrchidClient();
    expect(() =>
      client.expandPath("/subscriptions/{subscriptionId}", { subscriptionId: "../../etc" })
    ).toThrow("Invalid path parameter subscriptionId");
    expect(client.expandPath("/a/{b}", { b: "ok-value" })).toBe("/a/ok-value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${TEMPLATE_PATH}`,
      `HEAD ${TEMPLATE_PATH}/{versionSetId}`,
      `GET ${TEMPLATE_PATH}/{versionSetId}`,
      `PUT ${TEMPLATE_PATH}/{versionSetId}`,
      `PATCH ${TEMPLATE_PATH}/{versionSetId}`,
      `DELETE ${TEMPLATE_PATH}/{versionSetId}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "vs-1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "api_version_set_list_by_service");
    if (!tool) {
      throw new Error("api_version_set_list_by_service tool missing");
    }
    const result = await tool.handler(IDS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"vs-1\"}]}");
  });

  test("get and get_entity_tag tools call the mock server", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "HEAD"
        ? new Response(null, { status: 200, headers: { ETag: "\"tag\"" } })
        : json({ name: VERSION_SET_ID })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const head = await server.callTool("api_version_set_get_entity_tag", {
      ...IDS,
      versionSetId: VERSION_SET_ID,
    });
    expect(head.isError).toBeUndefined();
    expect(head.content[0]?.text).toBe("{\"status\":200,\"etag\":\"\\\"tag\\\"\"}");
    const get = await server.callTool("api_version_set_get", { ...IDS, versionSetId: VERSION_SET_ID });
    expect(get.content[0]?.text).toBe("{\"name\":\"vs-1\"}");
    expect(calls.map((call) => call.method)).toEqual(["HEAD", "GET"]);
  });

  test("create/update/delete tools send their payloads and report HTTP failures", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 200 });
      }
      return json({ name: VERSION_SET_ID }, init?.method === "PUT" ? 201 : 200);
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("api_version_set_create_or_update", {
      ...IDS,
      versionSetId: VERSION_SET_ID,
      body: { properties: { displayName: "v1", versioningScheme: "Segment" } },
    });
    expect(created.isError).toBeUndefined();
    const updated = await server.callTool("api_version_set_update", {
      ...IDS,
      versionSetId: VERSION_SET_ID,
      ifMatch: "\"e-1\"",
      body: { properties: { description: "d" } },
    });
    expect(updated.isError).toBeUndefined();
    const removed = await server.callTool("api_version_set_delete", {
      ...IDS,
      versionSetId: VERSION_SET_ID,
      ifMatch: "\"e-1\"",
    });
    expect(removed.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);

    const failing = createMcpServer(
      new OrchidClient({
        fetch: mockFetch(() => json({ error: { code: "Bad" } }, 400)).fetch,
        maxRetries: 0,
      })
    );
    const failure = await failing.callTool("api_version_set_get", {
      ...IDS,
      versionSetId: VERSION_SET_ID,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("invalid input and unknown tools return error results", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const invalid = await server.callTool("api_version_set_update", { ...IDS, versionSetId: "vs" });
    expect(invalid.isError).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
