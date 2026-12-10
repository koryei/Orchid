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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /enm/{db}/investigation",
      "GET /enm/{db}/query/compound/{term}/{representation}",
      "GET /enm/{db}/query/similarity",
      "GET /enm/{db}/query/smarts",
      "GET /enm/{db}/query/study",
      "GET /enm/{db}/substance",
      "GET /enm/{db}/substance/{uuid}",
      "GET /enm/{db}/substance/{uuid}/composition",
      "GET /enm/{db}/substance/{uuid}/structures",
      "GET /enm/{db}/substance/{uuid}/study",
      "GET /enm/{db}/substance/{uuid}/studySummary",
      "GET /select",
      "POST /select",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getInvestigationResults fills path params and forwards query params", async () => {
    const payload = { investigation: "NANOREG", name: "study", loValue: 12.5 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getInvestigationResults({
      type: "bystudytype",
      search: "PC_GRANULOMETRY_SECTION",
      inchikey: "YUYCVXFAYWRXLS-UHFFFAOYSA-N",
      page: 0,
      pagesize: 10,
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/enm/nanoreg1/investigation");
    expect(url.searchParams.get("type")).toBe("bystudytype");
    expect(url.searchParams.get("search")).toBe("PC_GRANULOMETRY_SECTION");
    expect(url.searchParams.get("inchikey")).toBe("YUYCVXFAYWRXLS-UHFFFAOYSA-N");
    expect(url.searchParams.get("pagesize")).toBe("10");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("searchByIdentifier encodes term and representation path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ feature: {}, dataEntry: {} }));
    const client = createClient({ fetch, database: "enanomapper" });
    await client.searchByIdentifier({
      term: "inchikey",
      representation: "stdinchikey",
      search: "LFQSCWFLJHTTHZ-UHFFFAOYSA-N",
      casesens: true,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/enm/enanomapper/query/compound/inchikey/stdinchikey");
    expect(url.searchParams.get("search")).toBe("LFQSCWFLJHTTHZ-UHFFFAOYSA-N");
    expect(url.searchParams.get("casesens")).toBe("true");
  });

  test("searchBySimilarity and searchBySmarts forward structure options", async () => {
    const { fetch, calls } = mockFetch(() => json({ feature: {}, dataEntry: {} }));
    const client = new OrchidClient({ fetch });
    await client.searchBySimilarity({
      search: "CC(=O)O",
      type: "smiles",
      threshold: 0.8,
      filterBySubstance: true,
      mol: false,
    });
    await client.searchBySmarts({ search: "c1ccccc1", dataset_uri: "https://data.enanomapper.net/dataset/1" });
    const similarity = new URL(calls[0]?.url ?? "");
    expect(similarity.pathname).toBe("/enm/nanoreg1/query/similarity");
    expect(similarity.searchParams.get("threshold")).toBe("0.8");
    expect(similarity.searchParams.get("filterBySubstance")).toBe("true");
    expect(similarity.searchParams.get("mol")).toBe("false");
    const smarts = new URL(calls[1]?.url ?? "");
    expect(smarts.pathname).toBe("/enm/nanoreg1/query/smarts");
    expect(smarts.searchParams.get("dataset_uri")).toBe("https://data.enanomapper.net/dataset/1");
  });

  test("getEndpointSummary forwards top category and category", async () => {
    const { fetch, calls } = mockFetch(() => json({ facet: { TOX: 3 } }));
    const client = new OrchidClient({ fetch });
    const result = await client.getEndpointSummary({ top: "TOX", category: "ENDPOINT" });
    expect(result).toEqual({ facet: { TOX: 3 } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/enm/nanoreg1/query/study");
    expect(url.searchParams.get("top")).toBe("TOX");
    expect(url.searchParams.get("category")).toBe("ENDPOINT");
  });

  test("getSubstances lists substances with search selectors", async () => {
    const { fetch, calls } = mockFetch(() => json({ substance: {} }));
    const client = new OrchidClient({ fetch });
    await client.getSubstances({ search: "titanium dioxide", type: "name", studysummary: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/enm/nanoreg1/substance");
    expect(url.searchParams.get("search")).toBe("titanium dioxide");
    expect(url.searchParams.get("type")).toBe("name");
    expect(url.searchParams.get("studysummary")).toBe("true");
  });

  test("getSubstanceByUUID repeats property_uris[] for every value", async () => {
    const { fetch, calls } = mockFetch(() => json({ substance: {} }));
    const client = new OrchidClient({ fetch });
    await client.getSubstanceByUUID({
      uuid: "IUC4-efdb21bb-e79f-3286-a988-b6f444525a6c",
      property_uris: ["https://data.enanomapper.net/property/1", "https://data.enanomapper.net/property/2"],
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/enm/nanoreg1/substance/IUC4-efdb21bb-e79f-3286-a988-b6f444525a6c");
    expect(url.searchParams.getAll("property_uris[]")).toEqual([
      "https://data.enanomapper.net/property/1",
      "https://data.enanomapper.net/property/2",
    ]);
  });

  test("getSubstanceComposition, getSubstanceStructures and study endpoints hit their paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ composition: {}, feature: {} }));
    const client = new OrchidClient({ fetch });
    const uuid = "NANOREG-123";
    await client.getSubstanceComposition({ uuid, all: true });
    await client.getSubstanceStructures({ uuid, page: 1, pagesize: 5 });
    await client.getSubstanceStudy({ uuid, top: "P-CHEM", property: "prop-uuid" });
    await client.getSubstanceStudySummary({ uuid, result: true });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `/enm/nanoreg1/substance/${uuid}/composition`,
      `/enm/nanoreg1/substance/${uuid}/structures`,
      `/enm/nanoreg1/substance/${uuid}/study`,
      `/enm/nanoreg1/substance/${uuid}/studySummary`,
    ]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("all")).toBe("true");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("page")).toBe("1");
    expect(new URL(calls[2]?.url ?? "").searchParams.get("top")).toBe("P-CHEM");
    expect(new URL(calls[3]?.url ?? "").searchParams.get("result")).toBe("true");
  });

  test("solrQueryGet forwards the Solr query string", async () => {
    const payload = { responseHeader: { status: 0, QTime: 3 }, response: { numFound: 2, docs: [] } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.solrQueryGet({ q: "*:*", start: 0, rows: 25, wt: "json" });
    expect(result.response?.numFound).toBe(2);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/select");
    expect(url.searchParams.get("q")).toBe("*:*");
    expect(url.searchParams.get("rows")).toBe("25");
    expect(url.searchParams.get("wt")).toBe("json");
  });

  test("solrQueryPost sends a JSON body and content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ responseHeader: { status: 0 }, response: { numFound: 0 } }));
    const client = new OrchidClient({ fetch });
    await client.solrQueryPost({
      wt: "json",
      body: { params: { fl: ["dbtag_hss", "name:name_hs"], rows: 20 }, facet: { owner_name: { type: "terms" } } },
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(sent.params.rows).toBe(20);
    expect(sent.params.fl).toEqual(["dbtag_hss", "name:name_hs"]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("wt")).toBe("json");
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ substance: {} }));
    const client = new OrchidClient({ fetch });
    await client.getSubstances({ search: "", type: undefined });
    expect([...new URL(calls[0]?.url ?? "").searchParams.keys()]).toEqual([]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ substance: {} })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getSubstances()).resolves.toEqual({ substance: {} });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getEndpointSummary().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getSubstanceByUUID({ uuid: "missing" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getSubstances()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getSubstances({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/select")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getSubstances()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_substances handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ substance: { name: "nano" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_substances");
    if (!tool) {
      throw new Error("list_substances tool missing");
    }
    const result = await tool.handler({ search: "nano", type: "name", pagesize: 7 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"substance\":{\"name\":\"nano\"}}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pagesize")).toBe("7");
  });

  test("solr_search_post validates input and forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ response: { numFound: 1 } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("solr_search_post", { body: { params: { rows: "many" } } });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("solr_search_post", { wt: "json", body: { params: { rows: 5 } } });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}").params.rows).toBe(5);
  });

  test("get_substance handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 500, message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_substance", { uuid: "abc" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
  });
});
