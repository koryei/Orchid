import { describe, expect, test } from "bun:test";
import { ApiError, OptimadeClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import {
  EmptyInput,
  EntryInfoInput,
  MCP_TOOLS,
  QueryParamsSchema,
  SingleEntryInput,
  createGetInfoTool,
  createGetStructureTool,
  createGetStructuresTool,
  createGetVersionsTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  accept: string | null;
  trace: string | null;
}

const INFO_SAMPLE = {
  data: {
    id: "/",
    type: "info",
    attributes: {
      api_version: "1.1.0",
      available_api_versions: [{ url: "http://optimade.local/v1", version: "1.1.0" }],
      available_endpoints: ["info", "links", "references", "structures"],
      entry_types_by_format: { json: ["structures", "references"] },
      formats: ["json"],
      is_index: false,
    },
  },
  meta: { query: { representation: "/info" }, api_version: "1.1.0", more_data_available: false },
};

const STRUCTURES_SAMPLE = {
  data: [
    {
      id: "exmpl/1",
      type: "structures",
      attributes: {
        last_modified: "2024-01-01T00:00:00Z",
        elements: ["O", "Si"],
        nelements: 2,
        elements_ratios: [0.6666666, 0.3333333],
        chemical_formula_descriptive: "SiO2",
        chemical_formula_reduced: "O2Si",
        chemical_formula_anonymous: "A2B",
        dimension_types: [1, 1, 1],
        nperiodic_dimensions: 3,
        lattice_vectors: [
          [4, 0, 0],
          [0, 4, 0],
          [0, 0, 4],
        ],
        cartesian_site_positions: [
          [0, 0, 0],
          [1, 1, 1],
        ],
        nsites: 2,
        species: [{ name: "Si", chemical_symbols: ["Si"], concentration: [1] }],
        species_at_sites: ["Si", "Si"],
        structure_features: [],
      },
    },
  ],
  meta: {
    query: { representation: "/structures" },
    api_version: "1.1.0",
    more_data_available: false,
    data_returned: 1,
    data_available: 1,
  },
};

const STRUCTURE_ONE_SAMPLE = {
  data: STRUCTURES_SAMPLE.data[0],
  meta: {
    query: { representation: "/structures/exmpl/1" },
    api_version: "1.1.0",
    more_data_available: false,
  },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function textResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/csv" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      accept: headers.get("accept"),
      trace: headers.get("x-trace"),
    });
    return queue.shift() ?? jsonResponse({ errors: [{ detail: "unexpected call" }] }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every OPTIMADE operation in the specification", () => {
    expect(SDK_ENDPOINTS.length).toBe(8);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain("GET /info");
    expect(keys).toContain("GET /info/{entry}");
    expect(keys).toContain("GET /links");
    expect(keys).toContain("GET /references");
    expect(keys).toContain("GET /references/{entry_id}");
    expect(keys).toContain("GET /structures");
    expect(keys).toContain("GET /structures/{entry_id}");
    expect(keys).toContain("GET /versions");
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.method).toBe("GET");
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS covers every OPTIMADE operation with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(8);
    const keys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`);
    for (const path of [
      "/info",
      "/info/{entry}",
      "/links",
      "/references",
      "/references/{entry_id}",
      "/structures",
      "/structures/{entry_id}",
      "/versions",
    ]) {
      expect(keys).toContain(`GET ${path}`);
    }
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.handler).toBe("function");
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(entry.description.length).toBeGreaterThan(0);
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
    expect(findTool("optimade_get_structures")?.path).toBe("/structures");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("OptimadeClient", () => {
  test("fetches /info from the default base URL", async () => {
    const mock = makeFetch([jsonResponse(INFO_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getInfo();

    expect(result.data.type).toBe("info");
    expect(result.data.attributes.api_version).toBe("1.1.0");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    expect(call?.accept).toBe("application/json");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("http://optimade.local");
    expect(url.pathname).toBe("/info");
  });

  test("encodes the entry path parameter for /info/{entry}", async () => {
    const mock = makeFetch([
      jsonResponse({
        data: {
          description: "structures",
          formats: ["json"],
          properties: {},
          output_fields_by_format: {},
        },
        meta: {},
      }),
    ]);
    const client = new OptimadeClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test/optimade",
    });
    await client.getEntryInfo("structures");

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/optimade/info/structures");
  });

  test("serialises listing query parameters for /structures", async () => {
    const mock = makeFetch([jsonResponse(STRUCTURES_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getStructures({
      filter: 'elements HAS ALL "Si", "O"',
      page_limit: 5,
      page_offset: 10,
      sort: "-nsites",
      response_fields: "chemical_formula_reduced,nsites",
      email_address: "user@example.com",
      include: "",
    });

    expect(result.data.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/structures");
    expect(url.searchParams.get("filter")).toBe('elements HAS ALL "Si", "O"');
    expect(url.searchParams.get("page_limit")).toBe("5");
    expect(url.searchParams.get("page_offset")).toBe("10");
    expect(url.searchParams.get("sort")).toBe("-nsites");
    expect(url.searchParams.get("response_fields")).toBe("chemical_formula_reduced,nsites");
    expect(url.searchParams.get("email_address")).toBe("user@example.com");
    expect(url.searchParams.has("include")).toBe(false);
  });

  test("fetches a single structure and a single reference by ID", async () => {
    const mock = makeFetch([
      jsonResponse(STRUCTURE_ONE_SAMPLE),
      jsonResponse({ data: { id: "ref/1", type: "references", attributes: {} }, meta: {} }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const structure = await client.getStructure("exmpl/1");
    const reference = await client.getReference("ref/1", { response_format: "json" });

    expect(structure.data.id).toBe("exmpl/1");
    expect(reference.data.id).toBe("ref/1");
    const first = new URL(mock.calls[0]?.url ?? "");
    expect(first.pathname).toBe("/structures/exmpl%2F1");
    const second = new URL(mock.calls[1]?.url ?? "");
    expect(second.pathname).toBe("/references/ref%2F1");
    expect(second.searchParams.get("response_format")).toBe("json");
  });

  test("returns CSV text from /versions and JSON from /links", async () => {
    const mock = makeFetch([
      textResponse("v1.0.0,v1.1.0\n"),
      jsonResponse({ data: [], meta: { more_data_available: false } }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const versions = await client.getVersions();
    const links = await client.getLinks({ page_limit: 1 });

    expect(versions).toBe("v1.0.0,v1.1.0\n");
    expect(links.data).toEqual([]);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/versions");
    const linksUrl = new URL(mock.calls[1]?.url ?? "");
    expect(linksUrl.pathname).toBe("/links");
    expect(linksUrl.searchParams.get("page_limit")).toBe("1");
  });

  test("retries a 429 honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ detail: "rate limited" }] }, 429, { "Retry-After": "0" }),
      jsonResponse(INFO_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getInfo();

    expect(result.data.id).toBe("/");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 502 and 503 responses before succeeding", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ detail: "bad gateway" }] }, 502),
      jsonResponse({ errors: [{ detail: "unavailable" }] }, 503),
      jsonResponse(STRUCTURES_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getStructures();

    expect(result.data.length).toBe(1);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ errors: [{ detail: "not found" }], meta: {} }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getStructure("missing")).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([textResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getInfo()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects negative pagination values before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(STRUCTURES_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getStructures({ page_limit: -1 })).rejects.toThrow(
      "page_limit must be a non-negative number"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects header values containing CRLF sequences", async () => {
    const mock = makeFetch([jsonResponse(INFO_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(client.getInfo()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("optimade_get_info handler calls the SDK and returns metadata", async () => {
    const mock = makeFetch([jsonResponse(INFO_SAMPLE)]);
    const tool = createGetInfoTool({ fetch: mock.fetch, headers: { "X-Trace": "abc" } });
    const parsed = tool.inputSchema.safeParse({});
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.data.attributes.formats).toEqual(["json"]);
    expect(mock.calls[0]?.trace).toBe("abc");
  });

  test("optimade_get_structures handler forwards validated query parameters", async () => {
    const mock = makeFetch([jsonResponse(STRUCTURES_SAMPLE)]);
    const tool = createGetStructuresTool({ fetch: mock.fetch });
    const result = await tool.handler({ filter: "nelements=2", page_limit: 3, page_number: 2 });

    expect(result.meta.data_available).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("filter")).toBe("nelements=2");
    expect(url.searchParams.get("page_limit")).toBe("3");
    expect(url.searchParams.get("page_number")).toBe("2");
  });

  test("optimade_get_structure handler encodes the entry ID", async () => {
    const mock = makeFetch([jsonResponse(STRUCTURE_ONE_SAMPLE)]);
    const tool = createGetStructureTool({ fetch: mock.fetch });
    const result = await tool.handler({ entry_id: "exmpl/1" });

    expect(result.data.id).toBe("exmpl/1");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/structures/exmpl%2F1");
  });

  test("optimade_get_versions handler returns CSV text", async () => {
    const mock = makeFetch([textResponse("v1.0.0\n")]);
    const tool = createGetVersionsTool({ fetch: mock.fetch });
    expect(await tool.handler({})).toBe("v1.0.0\n");
  });

  test("input schemas reject invalid values and unknown properties", () => {
    expect(QueryParamsSchema.safeParse({ page_limit: -5 }).success).toBe(false);
    expect(QueryParamsSchema.safeParse({ page_limit: 1.5 }).success).toBe(false);
    expect(QueryParamsSchema.safeParse({ unknown_param: "x" }).success).toBe(false);
    expect(EntryInfoInput.safeParse({ entry: "" }).success).toBe(false);
    expect(EntryInfoInput.safeParse({ entry: "structures", sort: "nsites" }).success).toBe(true);
    expect(SingleEntryInput.safeParse({ entry_id: "exmpl/1" }).success).toBe(true);
    expect(SingleEntryInput.safeParse({}).success).toBe(false);
    expect(EmptyInput.safeParse({}).success).toBe(true);
    expect(EmptyInput.safeParse({ extra: 1 }).success).toBe(false);
  });
});
