import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /data/v1/availability/",
      "GET /data/v1/constraint/{variable}",
      "GET /data/v1/map/new",
      "GET /data/v1/values",
      "GET /entity/v1",
      "GET /entity/v1/{relation}",
      "GET /search/v1/dataset",
      "GET /search/v1/question",
      "GET /suggest/v1/{type}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getAvailability forwards entity_id and app_token", async () => {
    const payload = { topics: { demographics: { id: "demographics", name: "Demographics" } } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getAvailability({ entityId: "0100000US,0400000US53", appToken: "tok" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("http://api.opendatanetwork.com");
    expect(url.pathname).toBe("/data/v1/availability/");
    expect(url.searchParams.get("entity_id")).toBe("0100000US,0400000US53");
    expect(url.searchParams.get("app_token")).toBe("tok");
  });

  test("getConstraintPermutations interpolates and encodes the variable path parameter", async () => {
    const payload = { permutations: [{ constraint_value: "2013" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.getConstraintPermutations("demographics.population.count", {
      entityId: "0100000US",
      constraint: "year",
    });
    expect(result.permutations?.[0]?.constraint_value).toBe("2013");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/data/v1/constraint/demographics.population.count");
    expect(url.searchParams.get("constraint")).toBe("year");
    expect(url.searchParams.get("entity_id")).toBe("0100000US");
  });

  test("createMap and getValues encode numbers, booleans and enums", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname === "/data/v1/map/new"
        ? json({ bounds: [[40.712, -74.227]], session_id: "abc" })
        : json({ data: [["year", "0100000US"]], forecast_info: { algorithm_name: "linear" } })
    );
    const client = new OrchidClient({ fetch });
    const map = await client.createMap({ variable: "demographics.population.count", entityId: "0400000US53" });
    expect(map.session_id).toBe("abc");
    const values = await client.getValues({
      variable: "demographics.population.count",
      entityId: "0100000US",
      forecast: 3,
      describe: true,
      format: "google",
    });
    expect(values.forecast_info?.algorithm_name).toBe("linear");
    const mapUrl = new URL(calls[0]?.url ?? "");
    expect(mapUrl.pathname).toBe("/data/v1/map/new");
    expect(mapUrl.searchParams.get("variable")).toBe("demographics.population.count");
    const valuesUrl = new URL(calls[1]?.url ?? "");
    expect(valuesUrl.searchParams.get("forecast")).toBe("3");
    expect(valuesUrl.searchParams.get("describe")).toBe("true");
    expect(valuesUrl.searchParams.get("format")).toBe("google");
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ entities: [] }));
    const client = new OrchidClient({ fetch });
    await client.getEntities({ entityName: "" });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("getEntities and getRelatives hit their documented paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ entities: [], relatives: [] }));
    const client = new OrchidClient({ fetch });
    await client.getEntities({ entityName: "washington", entityType: "region.state" });
    await client.getRelatives("parent", { entityId: "0400000US53", limit: 5 });
    const entitiesUrl = new URL(calls[0]?.url ?? "");
    expect(entitiesUrl.pathname).toBe("/entity/v1");
    expect(entitiesUrl.searchParams.get("entity_name")).toBe("washington");
    expect(entitiesUrl.searchParams.get("entity_type")).toBe("region.state");
    const relativesUrl = new URL(calls[1]?.url ?? "");
    expect(relativesUrl.pathname).toBe("/entity/v1/parent");
    expect(relativesUrl.searchParams.get("entity_id")).toBe("0400000US53");
    expect(relativesUrl.searchParams.get("limit")).toBe("5");
  });

  test("searchDatasets, searchQuestions and getSuggestions forward pagination", async () => {
    const { fetch, calls } = mockFetch(() => json({ datasets: [], questions: [], options: [] }));
    const client = new OrchidClient({ fetch });
    await client.searchDatasets({ entityId: "0100000US", limit: 25, offset: 50 });
    await client.searchQuestions({ query: "seattle", limit: 5 });
    await client.getSuggestions("entity", { query: "seattl", limit: 3, variableId: "demographics.population.count" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("offset")).toBe("50");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("query")).toBe("seattle");
    const suggestUrl = new URL(calls[2]?.url ?? "");
    expect(suggestUrl.pathname).toBe("/suggest/v1/entity");
    expect(suggestUrl.searchParams.get("limit")).toBe("3");
    expect(suggestUrl.searchParams.get("variable_id")).toBe("demographics.population.count");
  });

  test("sends the app token as X-App-Token header when configured on the client", async () => {
    const { fetch, calls } = mockFetch(() => json({ entities: [] }));
    const client = new OrchidClient({ fetch, appToken: "secret-token" });
    await client.getEntities({ entityId: "0100000US" });
    expect(calls[0]?.headers.get("X-App-Token")).toBe("secret-token");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("app_token")).toBeNull();
  });

  test("honours a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json({ options: [] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.getSuggestions("dataset", { query: "health" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/suggest/v1/dataset");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ entities: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getEntities()).resolves.toEqual({ entities: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getEntities().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad query" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.searchQuestions({ query: "(" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getEntities()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getEntities({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/entity/v1")).toThrow("Unsupported protocol");
  });

  test("buildUrl encodes query parameters for a known endpoint", () => {
    const client = new OrchidClient({ baseUrl: "http://api.opendatanetwork.com" });
    const url = client.buildUrl("/suggest/v1/dataset", { query: "health care", limit: 5 });
    expect(url.origin).toBe("http://api.opendatanetwork.com");
    expect(url.searchParams.get("query")).toBe("health care");
    expect(url.searchParams.get("limit")).toBe("5");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ entities: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getEntities()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /data/v1/availability/",
      "GET /data/v1/constraint/{variable}",
      "GET /data/v1/map/new",
      "GET /data/v1/values",
      "GET /entity/v1",
      "GET /entity/v1/{relation}",
      "GET /search/v1/dataset",
      "GET /search/v1/question",
      "GET /suggest/v1/{type}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("find_available_data handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ topics: { demographics: { id: "demographics" } } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "find_available_data");
    if (!tool) {
      throw new Error("find_available_data tool missing");
    }
    const result = await tool.handler({ entityId: "0100000US" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"topics\":{\"demographics\":{\"id\":\"demographics\"}}}");
  });

  test("get_entity_relatives validates input and forwards the relation", async () => {
    const { fetch, calls } = mockFetch(() => json({ relatives: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_entity_relatives", { relation: "cousin", entityId: "0100000US" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_entity_relatives", { relation: "child", entityId: "0400000US53", limit: 3 });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/entity/v1/child");
    expect(url.searchParams.get("limit")).toBe("3");
  });

  test("get_values handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 500, message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_values", { variable: "demographics.population.count" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });
});
