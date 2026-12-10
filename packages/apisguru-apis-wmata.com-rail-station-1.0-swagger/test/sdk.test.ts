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

function xml(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/xml" } });
}

const STATIONS_PAYLOAD = {
  Stations: [
    {
      Address: { City: "Washington", State: "DC", Street: "607 13th St. NW", Zip: "20005" },
      Code: "A01",
      Lat: 38.8983144732,
      LineCode1: "RD",
      LineCode2: null,
      LineCode3: null,
      LineCode4: null,
      Lon: -77.0280779971,
      Name: "Metro Center",
      StationTogether1: "C01",
      StationTogether2: "",
    },
  ],
};

const LINES_PAYLOAD = {
  Lines: [
    {
      DisplayName: "Red",
      EndStationCode: "B11",
      InternalDestination1: "A11",
      InternalDestination2: "B08",
      LineCode: "RD",
      StartStationCode: "A15",
    },
  ],
};

const PATH_PAYLOAD = {
  Path: [
    { DistanceToPrev: 0, LineCode: "SV", SeqNum: 1, StationCode: "N06", StationName: "Wiehle-Reston East" },
    { DistanceToPrev: 30867, LineCode: "SV", SeqNum: 2, StationCode: "N04", StationName: "Spring Hill" },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique method/path pair", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(16);
    expect(new Set(keys).size).toBe(16);
    expect(keys).toContain("GET /Lines");
    expect(keys).toContain("GET /json/jStations");
    expect(SDK_ENDPOINTS.every((e) => e.method === "GET" && e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getJsonStations decodes JSON and hits the /json/jStations path", async () => {
    const { fetch, calls } = mockFetch(() => json(STATIONS_PAYLOAD));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    const result = await client.getJsonStations();
    expect(result.Stations?.[0]?.Code).toBe("A01");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/Rail.svc/json/jStations");
    expect(url.searchParams.get("api_key")).toBe("client-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getJsonStations forwards the LineCode filter", async () => {
    const { fetch, calls } = mockFetch(() => json(STATIONS_PAYLOAD));
    const client = createClient({ fetch });
    await client.getJsonStations({ LineCode: "RD" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("LineCode")).toBe("RD");
    expect(url.searchParams.get("api_key")).toBeNull();
  });

  test("getJsonPath sends both required station codes", async () => {
    const { fetch, calls } = mockFetch(() => json(PATH_PAYLOAD));
    const client = new OrchidClient({ fetch });
    const result = await client.getJsonPath({ FromStationCode: "N06", ToStationCode: "G05" });
    expect(result.Path).toHaveLength(2);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/Rail.svc/json/jPath");
    expect(url.searchParams.get("FromStationCode")).toBe("N06");
    expect(url.searchParams.get("ToStationCode")).toBe("G05");
  });

  test("getJsonStationEntrances sends Lat/Lon/Radius and accepts a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ Entrances: [] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/Rail.svc/" });
    await client.getJsonStationEntrances({ Lat: 38.8978168, Lon: -77.0404246, Radius: 500 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/Rail.svc/json/jStationEntrances");
    expect(url.searchParams.get("Lat")).toBe("38.8978168");
    expect(url.searchParams.get("Lon")).toBe("-77.0404246");
    expect(url.searchParams.get("Radius")).toBe("500");
  });

  test("getLines returns the raw XML document", async () => {
    const body = "<LinesResp><Lines><Line><LineCode>RD</LineCode></Line></Lines></LinesResp>";
    const { fetch, calls } = mockFetch(() => xml(body));
    const client = new OrchidClient({ fetch });
    const result = await client.getLines();
    expect(result).toBe(body);
    expect(calls[0]?.headers.get("Accept")).toBe("application/xml");
  });

  test("getJsonLines retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(LINES_PAYLOAD)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getJsonLines()).resolves.toEqual(LINES_PAYLOAD);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getJsonStations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getJsonStationInfo({ StationCode: "A01" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getJsonStationParking()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getStations({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/Lines")).toThrow("Unsupported protocol");

    const { fetch } = mockFetch(() => json({}));
    const injected = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(injected.getJsonLines()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(16);
    expect(new Set(keys).size).toBe(16);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_json_stations handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(STATIONS_PAYLOAD));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_json_stations");
    if (!tool) {
      throw new Error("get_json_stations tool missing");
    }
    const result = await tool.handler({ LineCode: "RD" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(STATIONS_PAYLOAD);
  });

  test("get_path handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_path", { FromStationCode: "N06" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_path", { FromStationCode: "N06", ToStationCode: "G05" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("get_lines handler returns the XML text and rejects unknown tools", async () => {
    const { fetch } = mockFetch(() => xml("<LinesResp/>"));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_lines", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("<LinesResp/>");

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(16);
  });

  test("rejects an invalid line code through the Zod schema", async () => {
    const { fetch, calls } = mockFetch(() => json({ Stations: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_json_stations", { LineCode: "ZZ" });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});
