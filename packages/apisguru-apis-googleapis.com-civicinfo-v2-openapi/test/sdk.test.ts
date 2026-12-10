import { describe, expect, test } from "bun:test";
import { ApiError, CivicInfoClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import {
  DivisionsSearchInput,
  ElectionsListInput,
  MCP_TOOLS,
  RepresentativesByAddressInput,
  RepresentativesByDivisionInput,
  VoterInfoInput,
  createDivisionsSearchTool,
  createRepresentativesByDivisionTool,
  createVoterInfoTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  apiKey: string | null;
  accept: string | null;
}

const DIVISIONS_SAMPLE = {
  kind: "civicinfo#divisionSearchResponse",
  results: [
    { aliases: ["ocd-division/country:us/state:wy/cd:1"], name: "Wyoming", ocdId: "ocd-division/country:us/state:wy" },
  ],
};

const ELECTIONS_SAMPLE = {
  kind: "civicinfo#electionsQueryResponse",
  elections: [
    {
      electionDay: "2024-11-05",
      id: "2000",
      name: "VIP Test Election",
      ocdDivisionId: "ocd-division/country:us",
      shapeLookupBehavior: "shapeLookupEnabled",
    },
  ],
};

const REPRESENTATIVES_SAMPLE = {
  kind: "civicinfo#representativeInfoResponse",
  normalizedInput: { city: "Washington", line1: "1600 Pennsylvania Ave NW", state: "DC", zip: "20500" },
  divisions: {
    "ocd-division/country:us/district:dc": { name: "District of Columbia", officeIndices: [0] },
  },
  offices: [{ divisionId: "ocd-division/country:us/district:dc", name: "Mayor", officialIndices: [0] }],
  officials: [{ name: "Muriel Bowser", party: "Democratic", phones: ["202-727-2980"] }],
};

const DIVISION_DETAIL_SAMPLE = {
  divisions: { "ocd-division/country:us/state:ca": { name: "California", alsoKnownAs: [] } },
  offices: [{ name: "Governor", levels: ["administrativeArea1"], roles: ["headOfGovernment"] }],
  officials: [{ name: "Gavin Newsom", urls: ["https://www.gov.ca.gov"] }],
};

const VOTER_INFO_SAMPLE = {
  kind: "civicinfo#voterInfoResponse",
  election: { electionDay: "2024-11-05", id: "2000", name: "VIP Test Election" },
  normalizedInput: { line1: "1600 Pennsylvania Ave NW", city: "Washington", state: "DC" },
  pollingLocations: [
    { address: { line1: "100 Main St", city: "Washington" }, pollingHours: "7:00 to 20:00", notes: "Ramp entrance" },
  ],
  contests: [
    {
      ballotTitle: "For Mayor",
      candidates: [{ name: "Jane Doe", party: "Independent" }],
      district: { id: "1", name: "Ward 1", scope: "ward" },
      type: "General",
    },
  ],
  state: [{ name: "District of Columbia", electionAdministrationBody: { electionInfoUrl: "https://dcboe.test" } }],
  precinctId: "precinct-1",
};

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
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      apiKey: headers.get("x-goog-api-key"),
      accept: headers.get("accept"),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all five Civic Information operations", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(SDK_ENDPOINTS.length).toBe(5);
    expect(keys).toContain("GET /civicinfo/v2/divisions");
    expect(keys).toContain("GET /civicinfo/v2/elections");
    expect(keys).toContain("GET /civicinfo/v2/representatives");
    expect(keys).toContain("GET /civicinfo/v2/representatives/{ocdId}");
    expect(keys).toContain("GET /civicinfo/v2/voterinfo");
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.operationId.startsWith("civicinfo.")).toBe(true);
    }
  });

  test("MCP_TOOLS covers every endpoint with a schema and handler", () => {
    const keys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`);
    expect(MCP_TOOLS.length).toBe(5);
    expect(keys).toContain("GET /civicinfo/v2/divisions");
    expect(keys).toContain("GET /civicinfo/v2/elections");
    expect(keys).toContain("GET /civicinfo/v2/representatives");
    expect(keys).toContain("GET /civicinfo/v2/representatives/{ocdId}");
    expect(keys).toContain("GET /civicinfo/v2/voterinfo");
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.handler).toBe("function");
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(entry.description.length).toBeGreaterThan(0);
    }
    expect(findTool("civicinfo_voter_info")?.path).toBe("/civicinfo/v2/voterinfo");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("CivicInfoClient", () => {
  test("searches divisions with the query parameter and API key header", async () => {
    const mock = makeFetch([jsonResponse(DIVISIONS_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "secret-key" });
    const result = await client.searchDivisions({ query: "wyoming" });

    expect(result.results?.[0]?.ocdId).toBe("ocd-division/country:us/state:wy");
    expect(result.results?.[0]?.aliases?.length).toBe(1);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.apiKey).toBe("secret-key");
    expect(call?.accept).toBe("application/json");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://civicinfo.googleapis.com");
    expect(url.pathname).toBe("/civicinfo/v2/divisions");
    expect(url.searchParams.get("query")).toBe("wyoming");
  });

  test("lists elections and forwards common query parameters", async () => {
    const mock = makeFetch([jsonResponse(ELECTIONS_SAMPLE)]);
    const client = new CivicInfoClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test",
    });
    const result = await client.listElections({ productionDataOnly: true, prettyPrint: true, alt: "json" });

    expect(result.elections?.[0]?.id).toBe("2000");
    expect(result.elections?.[0]?.shapeLookupBehavior).toBe("shapeLookupEnabled");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/civicinfo/v2/elections");
    expect(url.searchParams.get("productionDataOnly")).toBe("true");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(mock.calls[0]?.apiKey).toBeNull();
  });

  test("looks up representatives by address with repeated array parameters", async () => {
    const mock = makeFetch([jsonResponse(REPRESENTATIVES_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.representativeInfoByAddress({
      address: "1600 Pennsylvania Ave NW, Washington, DC",
      includeOffices: true,
      levels: ["country", "locality"],
      roles: ["headOfGovernment", "legislatorUpperBody"],
    });

    expect(result.officials?.[0]?.name).toBe("Muriel Bowser");
    expect(result.divisions?.["ocd-division/country:us/district:dc"]?.officeIndices).toEqual([0]);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/civicinfo/v2/representatives");
    expect(url.searchParams.get("address")).toBe("1600 Pennsylvania Ave NW, Washington, DC");
    expect(url.searchParams.get("includeOffices")).toBe("true");
    expect(url.searchParams.getAll("levels")).toEqual(["country", "locality"]);
    expect(url.searchParams.getAll("roles")).toEqual(["headOfGovernment", "legislatorUpperBody"]);
  });

  test("encodes the ocdId path parameter for division lookups", async () => {
    const mock = makeFetch([jsonResponse(DIVISION_DETAIL_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.representativeInfoByDivision("ocd-division/country:us/state:ca", {
      recursive: true,
      roles: ["headOfGovernment"],
    });

    expect(result.offices?.[0]?.name).toBe("Governor");
    expect(result.officials?.[0]?.urls).toEqual(["https://www.gov.ca.gov"]);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/civicinfo/v2/representatives/ocd-division%2Fcountry%3Aus%2Fstate%3Aca");
    expect(url.searchParams.get("recursive")).toBe("true");
    expect(url.searchParams.getAll("roles")).toEqual(["headOfGovernment"]);
  });

  test("queries voter information for a registered address", async () => {
    const mock = makeFetch([jsonResponse(VOTER_INFO_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.voterInfoQuery({
      address: "1600 Pennsylvania Ave NW",
      electionId: "2000",
      officialOnly: false,
      returnAllAvailableData: true,
    });

    expect(result.pollingLocations?.[0]?.pollingHours).toBe("7:00 to 20:00");
    expect(result.contests?.[0]?.candidates?.[0]?.name).toBe("Jane Doe");
    expect(result.state?.[0]?.electionAdministrationBody?.electionInfoUrl).toBe("https://dcboe.test");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/civicinfo/v2/voterinfo");
    expect(url.searchParams.get("address")).toBe("1600 Pennsylvania Ave NW");
    expect(url.searchParams.get("electionId")).toBe("2000");
    expect(url.searchParams.get("officialOnly")).toBe("false");
    expect(url.searchParams.get("returnAllAvailableData")).toBe("true");
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(ELECTIONS_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listElections();

    expect(result.kind).toBe("civicinfo#electionsQueryResponse");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 502 and 503 responses before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "bad gateway" }, 502),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(DIVISIONS_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.searchDivisions();

    expect(result.results?.length).toBe(1);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 403 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "forbidden" }, 403)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listElections()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.searchDivisions()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty ocdId before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(DIVISION_DETAIL_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.representativeInfoByDivision("")).rejects.toThrow("ocdId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects header values containing CRLF sequences", async () => {
    const mock = makeFetch([jsonResponse(ELECTIONS_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(client.listElections()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("divisions search tool validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(DIVISIONS_SAMPLE)]);
    const tool = createDivisionsSearchTool({ fetch: mock.fetch, apiKey: "k" });
    const parsed = tool.inputSchema.safeParse({ query: "ocd-division/country:us" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.results?.[0]?.name).toBe("Wyoming");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/civicinfo/v2/divisions");
    expect(mock.calls[0]?.apiKey).toBe("k");
  });

  test("division representative tool splits ocdId from query options", async () => {
    const mock = makeFetch([jsonResponse(DIVISION_DETAIL_SAMPLE)]);
    const tool = createRepresentativesByDivisionTool({ fetch: mock.fetch });
    const result = await tool.handler({
      ocdId: "ocd-division/country:us/state:ca",
      levels: ["administrativeArea1"],
      recursive: false,
    });

    expect(result.divisions?.["ocd-division/country:us/state:ca"]?.name).toBe("California");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toContain("/civicinfo/v2/representatives/");
    expect(url.searchParams.get("recursive")).toBe("false");
    expect(url.searchParams.getAll("levels")).toEqual(["administrativeArea1"]);
  });

  test("voter info tool returns the full voter payload", async () => {
    const mock = makeFetch([jsonResponse(VOTER_INFO_SAMPLE)]);
    const tool = createVoterInfoTool({ fetch: mock.fetch });
    const result = await tool.handler({ address: "1600 Pennsylvania Ave NW", electionId: "2000" });

    expect(result.precinctId).toBe("precinct-1");
    expect(mock.calls.length).toBe(1);
  });

  test("schemas reject invalid enums, empty required strings and unknown properties", () => {
    expect(DivisionsSearchInput.safeParse({ query: "us", extra: true }).success).toBe(false);
    expect(ElectionsListInput.safeParse({ productionDataOnly: "yes" }).success).toBe(false);
    expect(RepresentativesByAddressInput.safeParse({ levels: ["galaxy"] }).success).toBe(false);
    expect(RepresentativesByDivisionInput.safeParse({ ocdId: "" }).success).toBe(false);
    expect(VoterInfoInput.safeParse({}).success).toBe(false);
    expect(VoterInfoInput.safeParse({ address: "1 Main St" }).success).toBe(true);
    expect(RepresentativesByAddressInput.safeParse({ address: "1 Main St", roles: ["judge"] }).success).toBe(true);
  });
});
