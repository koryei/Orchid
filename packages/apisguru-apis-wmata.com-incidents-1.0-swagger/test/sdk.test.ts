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

function xml(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/xml" } });
}

const busPayload = {
  BusIncidents: [
    {
      DateUpdated: "2014-10-28T08:13:03",
      Description: "90, 92, X1: traffic congestion at 8th & H St NE",
      IncidentID: "32297013-57B6-467F-BC6B-93DFA4115652",
      IncidentType: "Delay",
      RoutesAffected: ["90", "92", "X1"],
    },
  ],
};

const elevatorPayload = {
  ElevatorIncidents: [
    {
      DateOutOfServ: "2014-10-27T15:17:00",
      DateUpdated: "2014-10-28T06:28:30",
      DisplayOrder: 0,
      EstimatedReturnToService: "2014-10-30T23:59:59",
      LocationDescription: "Escalator between mezzanine and platform to Shady Grove",
      StationCode: "A03",
      StationName: "Dupont Circle, Q Street Entrance",
      SymptomCode: null,
      SymptomDescription: "Service Call",
      TimeOutOfService: "1517",
      UnitName: "A03N04",
      UnitStatus: null,
      UnitType: "ESCALATOR",
    },
  ],
};

const railPayload = {
  Incidents: [
    {
      DateUpdated: "2010-07-29T14:21:28",
      DelaySeverity: null,
      Description: "Red Line: residual delays to Glenmont",
      EmergencyText: null,
      EndLocationFullName: null,
      IncidentID: "3754F8B2-A0A6-494E-A4B5-82C9E72DFA74",
      IncidentType: "Delay",
      LinesAffected: "RD;",
      PassengerDelay: 0,
      StartLocationFullName: null,
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /BusIncidents",
      "GET /ElevatorIncidents",
      "GET /Incidents",
      "GET /json/BusIncidents",
      "GET /json/ElevatorIncidents",
      "GET /json/Incidents",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getBusIncidentsJson forwards the route filter and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(busPayload));
    const client = new OrchidClient({ fetch });
    const result = await client.getBusIncidentsJson({ route: "90" });
    expect(result.BusIncidents?.[0]?.IncidentType).toBe("Delay");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/Incidents.svc/json/BusIncidents");
    expect(url.searchParams.get("Route")).toBe("90");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toContain("application/json");
  });

  test("getElevatorIncidentsJson forwards the station code", async () => {
    const { fetch, calls } = mockFetch(() => json(elevatorPayload));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    const result = await client.getElevatorIncidentsJson({ stationCode: "A03" });
    expect(result.ElevatorIncidents?.[0]?.UnitType).toBe("ESCALATOR");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/json/ElevatorIncidents");
    expect(url.searchParams.get("StationCode")).toBe("A03");
  });

  test("getRailIncidentsJson sends the API key as the api_key header", async () => {
    const { fetch, calls } = mockFetch(() => json(railPayload));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const result = await client.getRailIncidentsJson();
    expect(result.Incidents?.[0]?.LinesAffected).toBe("RD;");
    expect(calls[0]?.headers.get("api_key")).toBe("secret-key");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api_key")).toBeNull();
  });

  test("sends the API key as a query parameter when configured", async () => {
    const { fetch, calls } = mockFetch(() => json({ Incidents: [] }));
    const client = new OrchidClient({ fetch, apiKey: "query-key", apiKeyIn: "query" });
    await client.getRailIncidentsJson();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api_key")).toBe("query-key");
    expect(calls[0]?.headers.get("api_key")).toBeNull();
  });

  test("XML endpoints return the raw document", async () => {
    const { fetch, calls } = mockFetch(() => xml("<IncidentsResp><Incidents /></IncidentsResp>"));
    const client = new OrchidClient({ fetch });
    const body = await client.getRailIncidentsXml();
    expect(body).toContain("<IncidentsResp>");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/Incidents.svc/Incidents");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(busPayload)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getBusIncidentsJson();
    expect(result.BusIncidents).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getRailIncidentsJson().catch((err: unknown) => err);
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
    await expect(client.getElevatorIncidentsJson()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getRailIncidentsJson()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getRailIncidentsJson({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/Incidents")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(railPayload));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.getRailIncidentsJson()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /BusIncidents",
      "GET /ElevatorIncidents",
      "GET /Incidents",
      "GET /json/BusIncidents",
      "GET /json/ElevatorIncidents",
      "GET /json/Incidents",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("json tool handlers execute the SDK calls", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/json/ElevatorIncidents") ? json(elevatorPayload) : json(railPayload)
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const elevator = tools.find((entry) => entry.name === "get_elevator_incidents_json");
    const rail = tools.find((entry) => entry.name === "get_rail_incidents_json");
    if (!elevator || !rail) {
      throw new Error("expected MCP tools missing");
    }
    const elevatorResult = await elevator.handler({ stationCode: "A03" });
    expect(elevatorResult.isError).toBeUndefined();
    expect(elevatorResult.content[0]?.text).toContain("A03N04");
    const railResult = await rail.handler({});
    expect(railResult.content[0]?.text).toContain("RD;");
    expect(calls).toHaveLength(2);
  });

  test("xml tool handler returns the raw document text", async () => {
    const { fetch } = mockFetch(() => xml("<BusIncidentsResp />"));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_bus_incidents_xml");
    if (!tool) {
      throw new Error("get_bus_incidents_xml tool missing");
    }
    const result = await tool.handler({ route: "X1" });
    expect(result.content[0]?.text).toBe("<BusIncidentsResp />");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_bus_incidents_json", { route: 90 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_bus_incidents_json", { route: "90" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools reports every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
    expect(server.name).toBe("apisguru-apis-wmata.com-incidents-1.0-swagger");
  });
});
