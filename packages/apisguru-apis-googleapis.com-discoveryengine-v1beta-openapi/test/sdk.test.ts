import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DiscoveryEngineClient,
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

function json(payload: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const base = "https://discoveryengine.googleapis.com";
const dataStore = "projects/p1/locations/global/collections/default_collection/dataStores/store1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with unique keys", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /v1beta/{dataStore}:completeQuery");
    expect(keys).toContain("DELETE /v1beta/{name}");
    expect(keys).toContain("GET /v1beta/{name}");
    expect(keys).toContain("PATCH /v1beta/{name}");
    expect(keys).toContain("POST /v1beta/{servingConfig}:search");
    expect(keys).toContain("POST /v1beta/{siteSearchEngine}:recrawlUris");
    expect(keys).toHaveLength(34);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("DiscoveryEngineClient", () => {
  test("completeQuery builds the colon-suffixed URL with query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ querySuggestions: [{ suggestion: "orchid" }] }));
    const client = new DiscoveryEngineClient({ fetch });
    const result = await client.completeQuery(dataStore, { query: "or", includeTailSuggestions: true });
    expect(result).toEqual({ querySuggestions: [{ suggestion: "orchid" }] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe(base);
    expect(url.pathname).toBe(`/v1beta/${dataStore}:completeQuery`);
    expect(url.searchParams.get("query")).toBe("or");
    expect(url.searchParams.get("includeTailSuggestions")).toBe("true");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getOperation and deleteTargetSite share the {name} template with their own verbs", async () => {
    const { fetch, calls } = mockFetch(() => json({ done: true }));
    const client = createClient({ fetch });
    await client.getOperation(`${dataStore}/operations/op1`);
    await client.deleteTargetSite(`${dataStore}/siteSearchEngine/targetSites/1`);
    expect(calls.map((call) => call.method)).toEqual(["GET", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1beta/${dataStore}/operations/op1`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/v1beta/${dataStore}/siteSearchEngine/targetSites/1`
    );
  });

  test("updateTargetSite sends a PATCH body and the update mask", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ name: `${dataStore}/siteSearchEngine/targetSites/1` })
    );
    const client = new DiscoveryEngineClient({ fetch });
    await client.updateTargetSite(
      `${dataStore}/siteSearchEngine/targetSites/1`,
      { updateMask: "providedUriPattern" },
      { providedUriPattern: "example.com" }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.searchParams.get("updateMask")).toBe("providedUriPattern");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ providedUriPattern: "example.com" });
  });

  test("listOperations forwards filter and pagination parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ operations: [] }));
    const client = new DiscoveryEngineClient({ fetch });
    await client.listOperations(dataStore, { filter: "done", pageSize: 5, pageToken: "t" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1beta/${dataStore}/operations`);
    expect(url.searchParams.get("filter")).toBe("done");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("t");
  });

  test("search and recommend post JSON bodies to the servingConfig template", async () => {
    const servingConfig = `${dataStore}/servingConfigs/default_search`;
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith(":search") ? json({ results: [] }) : json({ results: [{ id: "d1" }] })
    );
    const client = new DiscoveryEngineClient({ fetch });
    await client.search(servingConfig, { query: "orchid", pageSize: 3 });
    await client.recommend(servingConfig, { userEvent: { eventType: "search" } });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1beta/${servingConfig}:search`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`/v1beta/${servingConfig}:recommend`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ query: "orchid", pageSize: 3 });
  });

  test("collectUserEvent sends the required userEvent query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new DiscoveryEngineClient({ fetch });
    await client.collectUserEvent(dataStore, { userEvent: "eventType%3Dsearch", ets: "1700000000" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1beta/${dataStore}/userEvents:collect`);
    expect(url.searchParams.get("userEvent")).toBe("eventType%3Dsearch");
    expect(url.searchParams.get("ets")).toBe("1700000000");
  });

  test("access token, api key and common query parameters are attached to requests", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new DiscoveryEngineClient({
      fetch,
      accessToken: "token-value",
      apiKey: "key-value",
      query: { prettyPrint: false, alt: "json" },
    });
    await client.listSchemas(dataStore);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("X-Goog-Api-Key")).toBe("key-value");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
  });

  test("rejects path traversal, missing parameters and foreign origins", async () => {
    const client = new DiscoveryEngineClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getOperation("../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getOperation("a/./b")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/v1beta/{name}")).toThrow("Missing required path parameter");
    expect(() =>
      new DiscoveryEngineClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1beta/x")
    ).toThrow("Unsupported protocol");
  });

  test("retries 429 honouring Retry-After and retries 503 before surfacing ApiError", async () => {
    const retry = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "quota" }, 429, { "Retry-After": "0" }) : json({ dataStores: [] })
    );
    const client = new DiscoveryEngineClient({ fetch: retry.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listDataStores(dataStore)).resolves.toEqual({ dataStores: [] });
    expect(retry.calls).toHaveLength(2);

    const failing = mockFetch(() => json({ error: "unavailable" }, 503));
    const retrying = new DiscoveryEngineClient({
      fetch: failing.fetch,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await retrying.listDataStores(dataStore).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "unavailable" });
    }
    expect(failing.calls).toHaveLength(2);
  });

  test("does not retry 4xx errors and rejects malformed JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 404 } }, 404));
    const client = new DiscoveryEngineClient({ fetch, maxRetries: 3 });
    await expect(client.getOperation("projects/p/locations/global/operations/x")).rejects.toThrow(
      "HTTP 404"
    );
    expect(calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{oops", { status: 200 }));
    const parsing = new DiscoveryEngineClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(parsing.listDataStores(dataStore)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection and honours the caller abort signal", async () => {
    const injected = new DiscoveryEngineClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(injected.listDataStores(dataStore)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );

    const controller = new AbortController();
    const aborted: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new DiscoveryEngineClient({ fetch: aborted, maxRetries: 0 });
    await expect(client.listDataStores(dataStore, {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((entry) => entry.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(typeof entry.handler).toBe("function");
      expect(entry.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_data_stores handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ dataStores: [{ name: "store1" }] }));
    const tools = createMcpTools(new DiscoveryEngineClient({ fetch }));
    const entry = tools.find((candidate) => candidate.name === "list_data_stores");
    if (!entry) {
      throw new Error("list_data_stores tool missing");
    }
    const result = await entry.handler({ parent: dataStore, pageSize: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"dataStores":[{"name":"store1"}]}');
  });

  test("search validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "denied" }, 403));
    const server = createMcpServer(new DiscoveryEngineClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("search", { servingConfig: "" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);

    const failure = await server.callTool("search", {
      servingConfig: `${dataStore}/servingConfigs/s`,
      body: { query: "orchid" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers every endpoint", async () => {
    const server = createMcpServer(
      new DiscoveryEngineClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-discoveryengine-v1beta-openapi");
    expect(server.version).toBe("v1beta");
  });
});
