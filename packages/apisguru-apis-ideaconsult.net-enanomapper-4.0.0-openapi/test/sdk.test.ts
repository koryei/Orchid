import { describe, expect, test } from "bun:test";
import {
  ApiError,
  EnanoMapperClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import { MCP_TOOLS, createMcpTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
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
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const SUBSTANCE_UUID = "IUC6-UUID-0001";

const DATASET = {
  model_uri: "https://api.ideaconsult.net/enanomapper",
  feature: { name: "SIZE" },
  dataEntry: { values: [12.5] },
  query: { search: "TiO2" },
};

const SOLR_RESPONSE = {
  responseHeader: { status: 0, QTime: 4, zkConnected: false },
  response: { numFound: 2, start: 0, maxScore: 1.5, docs: [{ type_s: "substance" }, { type_s: "composition" }] },
};

const INVESTIGATION = {
  investigation: "NANOREG",
  assay: "A1",
  topcategory: "P-CHEM",
  endpointcategory: "SIZE",
  effectendpoint: "Size",
  loValue: 12.5,
  unit: "nm",
  s_uuid: SUBSTANCE_UUID,
};

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS cover the same OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(13);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(sdkKeys.size).toBe(13);
    expect(sdkKeys.has("GET /select")).toBe(true);
    expect(sdkKeys.has("POST /select")).toBe(true);
    expect(sdkKeys.has("GET /enm/{db}/substance/{uuid}/studySummary")).toBe(true);

    const mcpKeys = new Set(MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`));
    expect(mcpKeys).toEqual(sdkKeys);
    for (const toolEntry of MCP_TOOLS) {
      expect(typeof toolEntry.handler).toBe("function");
      expect(typeof toolEntry.inputSchema.safeParse).toBe("function");
      expect(toolEntry.description.length).toBeGreaterThan(10);
    }
    expect(findTool("solr_search_post")?.method).toBe("POST");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("EnanoMapperClient", () => {
  test("getInvestigationResults sends path and query parameters", async () => {
    const mock = makeFetch([jsonResponse(INVESTIGATION)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getInvestigationResults("nanoreg1", {
      type: "bystudytype",
      search: "PC_GRANULOMETRY_SECTION",
      inchikey: "YUYCVXFAYWRXLS-UHFFFAOYSA-N",
      page: 0,
      pagesize: 10,
    });

    expect(result.topcategory).toBe("P-CHEM");
    expect(result.loValue).toBe(12.5);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.ideaconsult.net");
    expect(url.pathname).toBe("/enanomapper/enm/nanoreg1/investigation");
    expect(url.searchParams.get("type")).toBe("bystudytype");
    expect(url.searchParams.get("search")).toBe("PC_GRANULOMETRY_SECTION");
    expect(url.searchParams.get("inchikey")).toBe("YUYCVXFAYWRXLS-UHFFFAOYSA-N");
    expect(url.searchParams.get("pagesize")).toBe("10");
    expect(url.searchParams.has("id")).toBe(false);
  });

  test("searchByIdentifier fills both path placeholders and encodes them", async () => {
    const mock = makeFetch([jsonResponse(DATASET)]);
    const client = new EnanoMapperClient({ fetch: mock.fetch, baseUrl: "https://example.test/api" });
    const result = await client.searchByIdentifier("enanomapper", {
      term: "inchikey",
      representation: "stdinchikey",
      search: "RJTJHWDRWSMTLW-UHFFFAOYSA-N",
      casesens: true,
    });

    expect(result.feature).toEqual({ name: "SIZE" });
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/enm/enanomapper/query/compound/inchikey/stdinchikey");
    expect(url.searchParams.get("search")).toBe("RJTJHWDRWSMTLW-UHFFFAOYSA-N");
    expect(url.searchParams.get("casesens")).toBe("true");
  });

  test("searchBySimilarity sends the threshold while searchBySmarts omits it", async () => {
    const mock = makeFetch([jsonResponse(DATASET), jsonResponse(DATASET)]);
    const client = createClient({ fetch: mock.fetch });
    await client.searchBySimilarity("nanoreg2", { search: "CCO", type: "smiles", threshold: 0.8 });
    await client.searchBySmarts("nanoreg2", { search: "CCO", type: "smiles", threshold: 0.8 });

    const similarityUrl = new URL(mock.calls[0]?.url ?? "");
    const smartsUrl = new URL(mock.calls[1]?.url ?? "");
    expect(similarityUrl.pathname).toBe("/enanomapper/enm/nanoreg2/query/similarity");
    expect(similarityUrl.searchParams.get("threshold")).toBe("0.8");
    expect(smartsUrl.pathname).toBe("/enanomapper/enm/nanoreg2/query/smarts");
    expect(smartsUrl.searchParams.has("threshold")).toBe(false);
    expect(smartsUrl.searchParams.get("search")).toBe("CCO");
  });

  test("substance endpoints route to their distinct paths", async () => {
    const mock = makeFetch([
      jsonResponse({ substance: { name: "TiO2" } }),
      jsonResponse({ composition: [], feature: {} }),
      jsonResponse(DATASET),
      jsonResponse({ study: [] }),
      jsonResponse({ facet: {} }),
      jsonResponse({ substance: [] }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    await client.getSubstanceByUUID("nanoreg1", SUBSTANCE_UUID, {
      property_uris: ["https://data.enanomapper.net/property/1"],
    });
    await client.getSubstanceComposition("nanoreg1", SUBSTANCE_UUID, { all: true });
    await client.getSubstanceStructures("nanoreg1", SUBSTANCE_UUID, { page: 1, pagesize: 5 });
    await client.getSubstanceStudy("nanoreg1", SUBSTANCE_UUID, { top: "TOX" });
    await client.getSubstanceStudySummary("nanoreg1", SUBSTANCE_UUID, { result: true });
    await client.getSubstances("nanoreg1", { type: "name", search: "TiO2" });

    const paths = mock.calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([
      `/enanomapper/enm/nanoreg1/substance/${SUBSTANCE_UUID}`,
      `/enanomapper/enm/nanoreg1/substance/${SUBSTANCE_UUID}/composition`,
      `/enanomapper/enm/nanoreg1/substance/${SUBSTANCE_UUID}/structures`,
      `/enanomapper/enm/nanoreg1/substance/${SUBSTANCE_UUID}/study`,
      `/enanomapper/enm/nanoreg1/substance/${SUBSTANCE_UUID}/studySummary`,
      "/enanomapper/enm/nanoreg1/substance",
    ]);
    const propertyUrl = new URL(mock.calls[0]?.url ?? "");
    expect(propertyUrl.searchParams.get("property_uris[]")).toBe("https://data.enanomapper.net/property/1");
    expect(new URL(mock.calls[1]?.url ?? "").searchParams.get("all")).toBe("true");
    expect(new URL(mock.calls[3]?.url ?? "").searchParams.get("top")).toBe("TOX");
  });

  test("solrQueryPost sends a JSON body and content type", async () => {
    const mock = makeFetch([jsonResponse(SOLR_RESPONSE)]);
    const client = createClient({ fetch: mock.fetch });
    const body = { params: { fl: ["name:name_hs"], rows: 20 }, facet: { owner_name: { type: "terms" } } };
    const result = await client.solrQueryPost(body, { wt: "json" });

    expect(result.response?.numFound).toBe(2);
    expect(mock.calls[0]?.method).toBe("POST");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/enanomapper/select");
    expect(url.searchParams.get("wt")).toBe("json");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ facet: { A: 1 } }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getEndpointSummary("nanoreg1", { top: "P-CHEM" });

    expect(result.facet).toEqual({ A: 1 });
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ facet: { B: 2 } }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getEndpointSummary("nanoreg1");

    expect(result.facet).toEqual({ B: 2 });
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getSubstanceByUUID("nanoreg1", "missing")).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a successful response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.solrQueryGet({ q: "*:*" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing path parameter before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(DATASET)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getSubstanceByUUID("nanoreg1", "")).rejects.toThrow("Missing path parameter: uuid");
    expect(mock.calls.length).toBe(0);
  });

  test("blocks CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(DATASET)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "value\r\nInjected: 1" } });

    await expect(client.getEndpointSummary("nanoreg1")).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects non-http protocols in the base URL", async () => {
    const mock = makeFetch([jsonResponse(DATASET)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getEndpointSummary("nanoreg1")).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("every MCP_TOOLS entry has an executable handler for its endpoint", async () => {
    const mock = makeFetch(MCP_TOOLS.map(() => jsonResponse(DATASET)));
    const tools = createMcpTools({ fetch: mock.fetch });

    const inputs: Record<string, unknown> = {
      get_investigation_results: { db: "nanoreg1", type: "byinvestigation", search: "INV-1" },
      search_compound_by_identifier: { db: "nanoreg1", term: "search", representation: "all", search: "CCO" },
      search_by_similarity: { db: "nanoreg1", search: "CCO", threshold: 0.7 },
      search_by_smarts: { db: "nanoreg1", search: "CCO" },
      get_endpoint_summary: { db: "nanoreg1", top: "P-CHEM" },
      list_substances: { db: "nanoreg1", type: "name", search: "TiO2" },
      get_substance: { db: "nanoreg1", uuid: SUBSTANCE_UUID },
      get_substance_composition: { db: "nanoreg1", uuid: SUBSTANCE_UUID },
      get_substance_structures: { db: "nanoreg1", uuid: SUBSTANCE_UUID },
      get_substance_study: { db: "nanoreg1", uuid: SUBSTANCE_UUID },
      get_substance_study_summary: { db: "nanoreg1", uuid: SUBSTANCE_UUID },
      solr_search_get: { q: "*:*", rows: 5 },
      solr_search_post: { body: { params: { rows: 5 } } },
    };

    for (const entry of tools) {
      const input = inputs[entry.name];
      expect(input).toBeDefined();
      const parsed = entry.inputSchema.safeParse(input);
      expect(parsed.success).toBe(true);
      if (!parsed.success) continue;
      const output = await entry.handler(parsed.data);
      expect(output).toBeDefined();
    }
    expect(mock.calls.length).toBe(MCP_TOOLS.length);
  });

  test("solr_search_post handler forwards the JSON body", async () => {
    const mock = makeFetch([jsonResponse(SOLR_RESPONSE)]);
    const tool = createMcpTools({ fetch: mock.fetch }).find((entry) => entry.name === "solr_search_post");
    expect(tool).toBeDefined();
    const parsed = tool?.inputSchema.safeParse({
      body: { params: { fl: ["dbtag_hss"], rows: 20 }, facet: { owner_name: { type: "terms" } } },
      wt: "json",
    });
    expect(parsed?.success).toBe(true);
    if (!tool || !parsed || !parsed.success) return;

    const result = (await tool.handler(parsed.data)) as typeof SOLR_RESPONSE;
    expect(result.response?.docs?.length).toBe(2);
    expect(mock.calls[0]?.method).toBe("POST");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").params.rows).toBe(20);
  });

  test("get_substance handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse({ substance: { publicname: "nano TiO2" } })]);
    const tools = createMcpTools({ fetch: mock.fetch });
    const entry = tools.find((candidate) => candidate.name === "get_substance");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ db: "calibrate", uuid: SUBSTANCE_UUID, pagesize: 2 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = (await entry.handler(parsed.data)) as { substance?: { publicname?: string } };
    expect(result.substance?.publicname).toBe("nano TiO2");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/enanomapper/enm/calibrate/substance/${SUBSTANCE_UUID}`);
    expect(url.searchParams.get("pagesize")).toBe("2");
  });

  test("schemas reject unknown properties and invalid enums", () => {
    const tool = findTool("search_by_similarity");
    expect(tool?.inputSchema.safeParse({ db: "nanoreg1", unexpected: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ db: "not-a-db" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ db: "nanoreg1", threshold: 5 }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ db: "nanoreg1", threshold: 0.5 }).success).toBe(true);
  });

  test("handler rejects input the schema refuses", async () => {
    const tool = findTool("get_endpoint_summary");
    expect(tool).toBeDefined();
    if (!tool) return;
    await expect(tool.handler({ db: "nanoreg1", top: "UNKNOWN" })).rejects.toBeDefined();
  });
});
