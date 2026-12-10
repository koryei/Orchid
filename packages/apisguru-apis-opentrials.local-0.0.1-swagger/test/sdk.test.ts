import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Source,
} from "../src/client";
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

const SAMPLE_SOURCES: readonly Source[] = [
  { id: "euctr", name: "EU Clinical Trials Register", type: "register" },
];

const SAMPLE_RECORD = {
  id: "r1",
  url: "https://opentrials.local/v1/records/r1",
  trial_id: "t1",
  trial_url: "https://opentrials.local/v1/trials/t1",
  source: { id: "s", name: "S" },
  source_url: "https://source.test/r1",
  public_title: "A trial",
  created_at: "2020-01-01T00:00:00Z",
  updated_at: "2020-01-02T00:00:00Z",
};

const SAMPLE_TRIAL = {
  id: "t1",
  url: "https://opentrials.local/v1/trials/t1",
  public_title: "A trial",
  locations: [],
  interventions: [],
  persons: [],
  organisations: [],
  records: [],
  publications: [],
  sources: [],
  risks_of_bias: [],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /conditions/{id}",
      "GET /document_categories",
      "GET /documents",
      "GET /documents/{id}",
      "GET /fda_applications",
      "GET /fda_applications/{id}",
      "GET /interventions/{id}",
      "GET /organisations/{id}",
      "GET /persons/{id}",
      "GET /publications/{id}",
      "GET /search",
      "GET /search/autocomplete/{in}",
      "GET /search/fda_documents",
      "GET /sources",
      "GET /trials/{id}",
      "GET /trials/{id}/records",
      "GET /trials/{trialId}/records/{id}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("listSources decodes a JSON array and hits /sources", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_SOURCES));
    const client = new OrchidClient({ fetch });
    const result = await client.listSources();
    expect(result).toEqual(SAMPLE_SOURCES);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://opentrials.local/v1/sources");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getCondition interpolates and encodes the path parameter", async () => {
    const condition = { id: "diabetes", name: "Diabetes", url: "https://opentrials.local/v1/conditions/diabetes" };
    const { fetch, calls } = mockFetch(() => json(condition));
    const client = createClient({ fetch });
    const result = await client.getCondition("type 2/diabetes");
    expect(result).toEqual(condition);
    expect(calls[0]?.url).toBe("https://opentrials.local/v1/conditions/type%202%2Fdiabetes");
  });

  test("listDocuments forwards pagination as query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ total_count: 0, items: [] }));
    const client = new OrchidClient({ fetch });
    await client.listDocuments({ page: 3, per_page: 50 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/documents");
    expect(url.searchParams.get("page")).toBe("3");
    expect(url.searchParams.get("per_page")).toBe("50");
  });

  test("listFDAApplications omits undefined query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ total_count: 1, items: [{ id: "NDA021436", url: "u" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listFDAApplications();
    expect(result.total_count).toBe(1);
    expect(new URL(calls[0]?.url ?? "").search).toBe("");
  });

  test("searchTrials builds the /search query", async () => {
    const { fetch, calls } = mockFetch(() => json({ total_count: 0, items: [] }));
    const client = new OrchidClient({ fetch });
    await client.searchTrials({ q: "public_title:(depression)", page: 2, per_page: 10 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/search");
    expect(url.searchParams.get("q")).toBe("public_title:(depression)");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("per_page")).toBe("10");
  });

  test("autocomplete interpolates the entity type", async () => {
    const { fetch, calls } = mockFetch(() => json({ total_count: 1, items: [{ id: "gb", name: "United Kingdom" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.autocomplete({ in: "location", q: "lond" });
    expect(result.items[0]?.name).toBe("United Kingdom");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/search/autocomplete/location");
  });

  test("searchFDADocuments forwards both q and text", async () => {
    const { fetch, calls } = mockFetch(() => json({ total_count: 0, items: [] }));
    const client = new OrchidClient({ fetch });
    await client.searchFDADocuments({ q: "aspirin", text: "headache" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/search/fda_documents");
    expect(url.searchParams.get("q")).toBe("aspirin");
    expect(url.searchParams.get("text")).toBe("headache");
  });

  test("getRecord fills both trialId and record id", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_RECORD));
    const client = new OrchidClient({ fetch });
    const result = await client.getRecord("trial-9", "rec-1");
    expect(result.id).toBe("r1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/trials/trial-9/records/rec-1");
  });

  test("getRecords and getTrial hit their paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/records") ? json([SAMPLE_RECORD]) : json(SAMPLE_TRIAL)
    );
    const client = new OrchidClient({ fetch });
    expect(await client.getRecords("t1")).toEqual([SAMPLE_RECORD]);
    const trial = await client.getTrial("t1");
    expect(trial.id).toBe("t1");
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual(["/v1/trials/t1/records", "/v1/trials/t1"]);
  });

  test("getDocument, getFDAApplication, getIntervention, getOrganisation and getPublication build entity paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "x", name: "N", url: "u" }));
    const client = new OrchidClient({ fetch });
    await client.getDocument("d1");
    await client.getFDAApplication("f1");
    await client.getIntervention("i1");
    await client.getOrganisation("o1");
    await client.getPublication("p1");
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      "/v1/documents/d1",
      "/v1/fda_applications/f1",
      "/v1/interventions/i1",
      "/v1/organisations/o1",
      "/v1/publications/p1",
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SAMPLE_SOURCES)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listSources()).resolves.toEqual(SAMPLE_SOURCES);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getPerson("p1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getTrial("missing")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listDocumentCategories()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getPublication("p1", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and path traversal", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/sources")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "https://example.test/v1" }).buildUrl("/../../etc/passwd")).toThrow(
      "Path escapes API base"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.listSources()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("list_sources handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SAMPLE_SOURCES));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_sources");
    if (!tool) {
      throw new Error("list_sources tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SAMPLE_SOURCES));
  });

  test("get_trial handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_trial", { id: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_trial", { id: "missing" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("autocomplete tool rejects unsupported entity types", async () => {
    const { fetch } = mockFetch(() => json({ total_count: 0, items: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const rejected = await server.callTool("autocomplete", { in: "trial" });
    expect(rejected.isError).toBe(true);
    const accepted = await server.callTool("autocomplete", { in: "location" });
    expect(accepted.isError).toBeUndefined();
  });

  test("get_record tool forwards both path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_RECORD));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_record", { trialId: "t1", id: "r1" });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/trials/t1/records/r1");
  });

  test("list_documents tool forwards pagination and validates bounds", async () => {
    const { fetch, calls } = mockFetch(() => json({ total_count: 0, items: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("list_documents", { per_page: 5 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("list_documents", { page: 2, per_page: 20 });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("page")).toBe("2");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(17);
  });
});
