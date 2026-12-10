import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OPEN_BANKING_MEDIA_TYPE,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type BranchDefinitionMeta,
  type FetchLike,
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
    headers: { "Content-Type": OPEN_BANKING_MEDIA_TYPE, ...headers },
  });
}

const SAMPLE: BranchDefinitionMeta = {
  meta: {
    Agreement:
      "Use of the APIs and any related data will be subject to the terms of the Open Licence and subject to terms and conditions",
    LastUpdated: "2024-01-01T00:00:00Z",
    License: "https://www.openbanking.org.uk/open-licence",
    TermsOfUse: "https://www.openbanking.org.uk/terms",
    TotalResults: 1,
  },
  data: [
    {
      Brand: [
        {
          BrandName: "HSBC UK",
          Branch: [
            {
              Identification: "BR-1",
              SequenceNumber: "0",
              Type: "Physical",
              CustomerSegment: ["Personal"],
              PostalAddress: {
                PostCode: "SW1A1AA",
                TownName: "London",
                Country: "GB",
                GeoLocation: { GeographicCoordinates: { Latitude: "51.50551621", Longitude: "-0.01801202" } },
              },
              Name: "HSBC London",
              SortCode: ["400003"],
            },
          ],
        },
      ],
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /open-banking/v2.2/branches",
      "GET /x-open-banking/v2.2/branches/country/{country}",
      "GET /x-open-banking/v2.2/branches/country/{country}/town/{town}",
      "GET /x-open-banking/v2.2/branches/geo-location/lat/{latitude}/long/{longitude}",
      "GET /x-open-banking/v2.2/branches/postcode/{postcode}",
      "GET /x-open-banking/v2.2/branches/sortcode/{sortcode}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getAllBranches decodes the Open Banking envelope", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const client = new OrchidClient({ fetch });
    const result = await client.getAllBranches();
    expect(result.meta.TotalResults).toBe(1);
    expect(result.data[0]?.Brand[0]?.Branch[0]?.Identification).toBe("BR-1");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://dikpeqbnwi3kx.cloudfront.net/open-banking/v2.2/branches");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe(OPEN_BANKING_MEDIA_TYPE);
  });

  test("path parameters are encoded and interpolated", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const client = createClient({ fetch });
    await client.getBranchesByCountry("GB");
    await client.getBranchesByCountryAndTown("GB", "Stratford Upon Avon");
    await client.getBranchesByPostcode("SW1A1AA");
    await client.getBranchesBySortCode("400003");
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      "/x-open-banking/v2.2/branches/country/GB",
      "/x-open-banking/v2.2/branches/country/GB/town/Stratford%20Upon%20Avon",
      "/x-open-banking/v2.2/branches/postcode/SW1A1AA",
      "/x-open-banking/v2.2/branches/sortcode/400003",
    ]);
  });

  test("geo-location sends radius as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.getBranchesByGeoLocation("51.50551621597067", -0.0180120225995, 5);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      "/api/x-open-banking/v2.2/branches/geo-location/lat/51.50551621597067/long/-0.0180120225995"
    );
    expect(url.searchParams.get("radius")).toBe("5");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ status: "429" }, 429, { "Retry-After": "0" }) : json(SAMPLE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getAllBranches();
    expect(result.meta.TotalResults).toBe(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ status: "503", title: "Service temporarily unavailable", description: "down" }, 503)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getAllBranches().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({
        status: "503",
        title: "Service temporarily unavailable",
        description: "down",
      });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "400" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getBranchesByPostcode("BAD")).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getAllBranches()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getAllBranches({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/open-banking/v2.2/branches")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json(SAMPLE));
    const injected = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    await expect(injected.getAllBranches()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /open-banking/v2.2/branches",
      "GET /x-open-banking/v2.2/branches/country/{country}",
      "GET /x-open-banking/v2.2/branches/country/{country}/town/{town}",
      "GET /x-open-banking/v2.2/branches/geo-location/lat/{latitude}/long/{longitude}",
      "GET /x-open-banking/v2.2/branches/postcode/{postcode}",
      "GET /x-open-banking/v2.2/branches/sortcode/{sortcode}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_all_branches handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SAMPLE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_all_branches");
    if (!tool) {
      throw new Error("get_all_branches tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").meta.TotalResults).toBe(1);
  });

  test("get_branches_by_geo_location validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ status: "500" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_branches_by_geo_location", { latitude: "1.0", longitude: "2.0" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_branches_by_geo_location", {
      latitude: "51.5",
      longitude: "-0.01",
      radius: 3,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("get_branches_by_sort_code rejects malformed sort codes", async () => {
    const { fetch } = mockFetch(() => json(SAMPLE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const bad = await server.callTool("get_branches_by_sort_code", { sortcode: "40-00-03" });
    expect(bad.isError).toBe(true);
    const good = await server.callTool("get_branches_by_sort_code", { sortcode: "400003" });
    expect(good.isError).toBeUndefined();
    expect(JSON.parse(good.content[0]?.text ?? "{}").data[0].Brand[0].Branch[0].Identification).toBe("BR-1");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(SAMPLE)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
