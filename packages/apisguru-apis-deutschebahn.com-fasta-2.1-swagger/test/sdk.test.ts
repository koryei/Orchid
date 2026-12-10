import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Facility,
  type FetchLike,
  type Station,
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

const elevator: Facility = {
  equipmentnumber: 10506216,
  type: "ELEVATOR",
  state: "ACTIVE",
  stationnumber: 2200,
  description: "Aufzug zu Gleis 12",
  geocoordX: 13.3695,
  geocoordY: 52.5251,
  operatorname: "DB Station&Service",
  stateExplanation: "in Betrieb",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /facilities",
      "GET /facilities/{equipmentnumber}",
      "GET /stations/{stationnumber}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("findFacilities serialises every filter as comma joined query params", async () => {
    const { fetch, calls } = mockFetch(() => json([elevator]));
    const client = new OrchidClient({ fetch, authorization: "Bearer token" });
    const result = await client.findFacilities({
      type: ["ELEVATOR", "ESCALATOR"],
      state: ["ACTIVE"],
      equipmentnumbers: [10506216, 10506217],
      stationnumber: 2200,
      area: ["13.3", "52.5", "13.4", "52.6"],
    });
    expect(result).toEqual([elevator]);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.deutschebahn.com");
    expect(url.pathname).toBe("/fasta/v2/facilities");
    expect(url.searchParams.get("type")).toBe("ELEVATOR,ESCALATOR");
    expect(url.searchParams.get("state")).toBe("ACTIVE");
    expect(url.searchParams.get("equipmentnumbers")).toBe("10506216,10506217");
    expect(url.searchParams.get("stationnumber")).toBe("2200");
    expect(url.searchParams.get("area")).toBe("13.3,52.5,13.4,52.6");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("findFacilities omits empty filters", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = createClient({ fetch });
    await client.findFacilities({ type: [], state: [], equipmentnumbers: [] });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("getFacilityByEquipmentNumber hits the templated path", async () => {
    const { fetch, calls } = mockFetch(() => json(elevator));
    const client = new OrchidClient({ fetch });
    const result = await client.getFacilityByEquipmentNumber(10506216);
    expect(result.equipmentnumber).toBe(10506216);
    expect(calls[0]?.url).toBe("https://api.deutschebahn.com/fasta/v2/facilities/10506216");
    expect(calls[0]?.method).toBe("GET");
  });

  test("findStationByStationNumber decodes the station payload", async () => {
    const station: Station = { stationnumber: 2200, name: "Köln Hbf", facilities: [elevator] };
    const { fetch, calls } = mockFetch(() => json(station));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const result = await client.findStationByStationNumber(2200);
    expect(result).toEqual(station);
    expect(calls[0]?.url).toBe("https://example.test/api/stations/2200");
  });

  test("rejects non-positive path identifiers before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(elevator));
    const client = new OrchidClient({ fetch });
    await expect(client.getFacilityByEquipmentNumber(0)).rejects.toThrow(RangeError);
    await expect(client.findStationByStationNumber(-1)).rejects.toThrow(RangeError);
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([elevator])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.findFacilities()).resolves.toEqual([elevator]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.findStationByStationNumber(2200).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getFacilityByEquipmentNumber(42)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.findFacilities()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.findFacilities({}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/facilities")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.findFacilities()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /facilities",
      "GET /facilities/{equipmentnumber}",
      "GET /stations/{stationnumber}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("find_facilities handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json([elevator]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "find_facilities");
    if (!tool) {
      throw new Error("find_facilities tool missing");
    }
    const result = await tool.handler({ stationnumber: 2200, state: ["ACTIVE"] });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "null")).toEqual([elevator]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("stationnumber")).toBe("2200");
    expect(url.searchParams.get("state")).toBe("ACTIVE");
  });

  test("get_facility_by_equipment_number handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_facility_by_equipment_number", {
      equipmentnumber: 0,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_facility_by_equipment_number", {
      equipmentnumber: 10506216,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("find_station_by_station_number handler returns station JSON", async () => {
    const station: Station = { stationnumber: 2200, name: "Köln Hbf" };
    const { fetch } = mockFetch(() => json(station));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("find_station_by_station_number", {
      stationnumber: 2200,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "null")).toEqual(station);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
