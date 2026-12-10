import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  WhereToCreditClient,
  createClient,
  type CalculateResult,
  type Program,
} from "../src/client.js";
import {
  MCP_TOOLS,
  calculateInput,
  createMcpServer,
  createTools,
  findTool,
  programsInput,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  contentType: string | null;
  authToken: string | null;
  body: string | null;
}

const PROGRAMS: Program[] = [
  {
    id: "united",
    programName: "MileagePlus",
    fullName: "United Airlines MileagePlus",
    denomination: "miles",
    airlines: ["UA", "UX"],
    tierNames: ["Member", "Silver", "Gold"],
  },
];

const CALCULATED: CalculateResult[] = [
  {
    success: true,
    value: {
      id: "itinerary-1",
      totals: [
        { id: "united", name: "MileagePlus", airlines: ["UA"], revenueBased: false, unpublished: false, value: 2500 },
      ],
    },
  },
];

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      contentType: headers.get("Content-Type"),
      authToken: headers.get("Authorization-Token"),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return queue.shift() ?? jsonResponse({ message: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const SEGMENT = { carrier: "UA", bookingClass: "Y", origin: "SFO", destination: "ORD" };

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(2);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain("POST /api/1.0/calculate");
    expect(keys).toContain("GET /api/1.0/programs");
  });

  test("MCP_TOOLS mirror SDK_ENDPOINTS with strict schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(2);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("wheretocredit_programs")?.method).toBe("GET");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("WhereToCreditClient", () => {
  test("getPrograms issues a GET to /api/1.0/programs", async () => {
    const mock = makeFetch([jsonResponse(PROGRAMS)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const programs = await client.getPrograms();

    expect(programs[0]?.programName).toBe("MileagePlus");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.body).toBeNull();
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/1.0/programs");
  });

  test("defaults to the wheretocredit.com origin", async () => {
    const mock = makeFetch([jsonResponse(PROGRAMS)]);
    const client = new WhereToCreditClient({ fetch: mock.fetch });
    await client.getPrograms();
    expect(new URL(mock.calls[0]?.url ?? "").origin).toBe("https://www.wheretocredit.com");
  });

  test("calculate posts the itinerary collection as a JSON body", async () => {
    const mock = makeFetch([jsonResponse(CALCULATED)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const itineraries = [
      { id: "itinerary-1", segments: [SEGMENT], ticketingCarrier: "UA", baseFareUSD: 320.5 },
      { segments: [{ ...SEGMENT, carrier: "AA", operatingCarrier: "MQ", distance: 500 }] },
    ];
    const result = await client.calculate(itineraries);

    expect(result[0]?.value?.totals?.[0]?.value).toBe(2500);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.contentType).toBe("application/json");
    expect(JSON.parse(call?.body ?? "[]")).toEqual(itineraries);
    expect(new URL(call?.url ?? "").pathname).toBe("/api/1.0/calculate");
  });

  test("sends the Authorization-Token header when an api key is configured", async () => {
    const mock = makeFetch([jsonResponse(PROGRAMS)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "subscriber-token" });
    await client.getPrograms();
    expect(mock.calls[0]?.authToken).toBe("subscriber-token");
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([jsonResponse({ message: "usage limit" }, 429, { "Retry-After": "0" }), jsonResponse(PROGRAMS)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const programs = await client.getPrograms();

    expect(programs.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 502 and 503 responses up to maxRetries", async () => {
    const mock = makeFetch([
      jsonResponse({ message: "bad gateway" }, 502),
      jsonResponse({ message: "unavailable" }, 503),
      jsonResponse(CALCULATED),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.calculate([{ segments: [SEGMENT] }]);

    expect(result.length).toBe(1);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on 400 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ message: "bad request" }, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.calculate([{ segments: [SEGMENT] }])).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response contains malformed JSON", async () => {
    const mock = makeFetch([new Response("{not json", { status: 200 })]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getPrograms()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a non-http base URL before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(PROGRAMS)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "ftp://example.test" });

    await expect(client.getPrograms()).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF injection in header values", async () => {
    const mock = makeFetch([jsonResponse(PROGRAMS)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(client.getPrograms()).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("every tool handler validates input and calls the matching SDK operation", async () => {
    const mock = makeFetch([jsonResponse(CALCULATED), jsonResponse(PROGRAMS)]);
    const server = createMcpServer({ fetch: mock.fetch });
    const argsByTool: Record<string, unknown> = {
      wheretocredit_calculate: [{ id: "itinerary-1", segments: [SEGMENT] }],
      wheretocredit_programs: {},
    };

    for (const tool of MCP_TOOLS) {
      const result = await server.callTool(tool.name, argsByTool[tool.name]);
      expect(result).toBeDefined();
    }
    expect(mock.calls.length).toBe(MCP_TOOLS.length);
    const calledKeys = mock.calls.map((call) => `${call.method} ${new URL(call.url).pathname}`);
    expect(calledKeys.sort()).toEqual(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort());
  });

  test("tool handlers reject invalid input before any HTTP call", async () => {
    const mock = makeFetch([jsonResponse(CALCULATED)]);
    const tools = createTools(new WhereToCreditClient({ fetch: mock.fetch }));
    const calculate = tools.find((tool) => tool.name === "wheretocredit_calculate");
    expect(calculate).toBeDefined();

    await expect(calculate?.handler([])).rejects.toThrow();
    await expect(calculate?.handler([{ segments: [{ carrier: "UAX", bookingClass: "Y", origin: "SFO", destination: "ORD" }] }])).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });

  test("unknown tool names are rejected", async () => {
    const mock = makeFetch([jsonResponse(PROGRAMS)]);
    const server = createMcpServer({ fetch: mock.fetch });
    await expect(server.callTool("nope", {})).rejects.toThrow("Unknown MCP tool: nope");
    expect(mock.calls.length).toBe(0);
  });

  test("calculate schema requires segments and rejects unknown properties", () => {
    expect(calculateInput.safeParse([{ segments: [] }]).success).toBe(false);
    expect(calculateInput.safeParse([{ segments: [SEGMENT], extra: 1 }]).success).toBe(false);
    expect(calculateInput.safeParse([{ segments: [SEGMENT] }]).success).toBe(true);
  });

  test("segment schema validates airport codes and booking classes", () => {
    expect(calculateInput.safeParse([{ segments: [{ ...SEGMENT, origin: "SF" }] }]).success).toBe(false);
    expect(calculateInput.safeParse([{ segments: [{ ...SEGMENT, bookingClass: "" }] }]).success).toBe(false);
    expect(calculateInput.safeParse([{ segments: [{ ...SEGMENT, departure: "not-a-date" }] }]).success).toBe(false);
    expect(
      calculateInput.safeParse([{ segments: [{ ...SEGMENT, departure: "2024-05-01T10:00:00Z", flightNumber: 12 }] }]).success
    ).toBe(true);
  });

  test("programs schema accepts an empty object only", () => {
    expect(programsInput.safeParse({}).success).toBe(true);
    expect(programsInput.safeParse({ id: "united" }).success).toBe(false);
  });
});
