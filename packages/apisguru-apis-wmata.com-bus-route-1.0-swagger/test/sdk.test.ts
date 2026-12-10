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

function xml(body: string, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/xml", ...headers } });
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const BUS_POSITIONS_XML =
  '<BusPositionsResp xmlns="http://www.wmata.com"><BusPositions><BusPosition>' +
  "<DateTime>2014-10-27T13:23:40</DateTime><Deviation>7.0000000000</Deviation>" +
  "<DirectionText>NORTH</DirectionText><RouteID>B30</RouteID><VehicleID>6217</VehicleID>" +
  "</BusPosition></BusPositions></BusPositionsResp>";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /BusPositions",
      "GET /RouteDetails",
      "GET /RouteSchedule",
      "GET /Routes",
      "GET /StopSchedule",
      "GET /Stops",
      "GET /json/jBusPositions",
      "GET /json/jRouteDetails",
      "GET /json/jRouteSchedule",
      "GET /json/jRoutes",
      "GET /json/jStopSchedule",
      "GET /json/jStops",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getBusPositions sends RouteID and returns the XML body", async () => {
    const { fetch, calls } = mockFetch(() => xml(BUS_POSITIONS_XML));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const result = await client.getBusPositions({ RouteID: "70" });
    expect(result).toBe(BUS_POSITIONS_XML);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/Bus.svc/BusPositions");
    expect(url.searchParams.get("RouteID")).toBe("70");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/xml");
    expect(calls[0]?.headers.get("api_key")).toBe("secret-key");
  });

  test("getBusPositions forwards the optional Lat/Lon/Radius search window", async () => {
    const { fetch, calls } = mockFetch(() => xml("<BusPositionsResp/>"));
    const client = createClient({ fetch });
    await client.getBusPositions({ Lat: "38.9", Lon: "-77.0", Radius: "500" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("Lat")).toBe("38.9");
    expect(url.searchParams.get("Lon")).toBe("-77.0");
    expect(url.searchParams.get("Radius")).toBe("500");
    expect(url.searchParams.has("RouteID")).toBe(false);
  });

  test("getRouteDetails requires RouteID and forwards Date", async () => {
    const { fetch, calls } = mockFetch(() => xml("<RouteDetailsInfo/>"));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.getRouteDetails({ RouteID: "B30", Date: "2014-10-27" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/RouteDetails");
    expect(url.searchParams.get("RouteID")).toBe("B30");
    expect(url.searchParams.get("Date")).toBe("2014-10-27");
  });

  test("getRouteSchedule serializes the boolean IncludingVariations flag", async () => {
    const { fetch, calls } = mockFetch(() => xml("<RouteScheduleInfo/>"));
    const client = new OrchidClient({ fetch });
    await client.getRouteSchedule({ RouteID: "B30", IncludingVariations: true, Date: "2014-10-27" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/Bus.svc/RouteSchedule");
    expect(url.searchParams.get("IncludingVariations")).toBe("true");
    expect(url.searchParams.get("Date")).toBe("2014-10-27");
  });

  test("getRoutes and getStopSchedule hit their XML paths", async () => {
    const { fetch, calls } = mockFetch(() => xml("<Resp/>"));
    const client = new OrchidClient({ fetch });
    await client.getRoutes();
    await client.getStopSchedule({ StopID: "1001195", Date: "2014-10-27" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/Bus.svc/Routes");
    const stopUrl = new URL(calls[1]?.url ?? "");
    expect(stopUrl.pathname).toBe("/Bus.svc/StopSchedule");
    expect(stopUrl.searchParams.get("StopID")).toBe("1001195");
    expect(stopUrl.searchParams.get("Date")).toBe("2014-10-27");
  });

  test("getStops forwards a geo window and omits unset params", async () => {
    const { fetch, calls } = mockFetch(() => xml("<StopsResp/>"));
    const client = new OrchidClient({ fetch });
    await client.getStops({ Lat: 38.878586, Lon: -76.989626, Radius: 500 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/Bus.svc/Stops");
    expect(url.searchParams.get("Lat")).toBe("38.878586");
    expect(url.searchParams.get("Lon")).toBe("-76.989626");
    expect(url.searchParams.get("Radius")).toBe("500");
  });

  test("getJsonRoutes parses JSON and requests an application/json Accept header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Routes: [{ RouteID: "10A", Name: "10A - HUNTING POINT -PENTAGON" }] })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.getJsonRoutes();
    expect(result).toEqual({ Routes: [{ RouteID: "10A", Name: "10A - HUNTING POINT -PENTAGON" }] });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/Bus.svc/json/jRoutes");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getJsonBusPositions and getJsonStops forward their query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ BusPositions: [] }));
    const client = new OrchidClient({ fetch });
    await client.getJsonBusPositions({ RouteID: "70", Lat: "38.9", Lon: "-77.0", Radius: "500" });
    await client.getJsonStops({ Lat: "38.9", Lon: "-77.0", Radius: "500" });
    const busUrl = new URL(calls[0]?.url ?? "");
    expect(busUrl.pathname).toBe("/Bus.svc/json/jBusPositions");
    expect(busUrl.searchParams.get("RouteID")).toBe("70");
    expect(busUrl.searchParams.get("Radius")).toBe("500");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/Bus.svc/json/jStops");
  });

  test("getJsonRouteDetails, getJsonRouteSchedule and getJsonStopSchedule forward params", async () => {
    const { fetch, calls } = mockFetch(() => json({ Direction0: [] }));
    const client = new OrchidClient({ fetch });
    await client.getJsonRouteDetails({ RouteID: "B30", Date: "2014-10-27" });
    await client.getJsonRouteSchedule({ RouteID: "B30", IncludingVariations: true });
    await client.getJsonStopSchedule({ StopID: "3002578", Date: "2014-10-27" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/Bus.svc/json/jRouteDetails");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("Date")).toBe("2014-10-27");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/Bus.svc/json/jRouteSchedule");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("IncludingVariations")).toBe("true");
    expect(new URL(calls[2]?.url ?? "").pathname).toBe("/Bus.svc/json/jStopSchedule");
    expect(new URL(calls[2]?.url ?? "").searchParams.get("StopID")).toBe("3002578");
  });

  test("rejects malformed JSON on a successful JSON response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getJsonRoutes()).rejects.toThrow();
  });

  test("sends the API key as a query parameter when apiKeyInQuery is set", async () => {
    const { fetch, calls } = mockFetch(() => xml("<RouteScheduleInfo/>"));
    const client = new OrchidClient({ fetch, apiKey: "query-key", apiKeyInQuery: true });
    await client.getRouteSchedule({ RouteID: "B30" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("api_key")).toBe("query-key");
    expect(calls[0]?.headers.get("api_key")).toBeNull();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? xml("slow down", 429, { "Retry-After": "0" }) : xml("<RouteDetailsInfo/>")
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getRouteDetails({ RouteID: "B30" })).resolves.toBe("<RouteDetailsInfo/>");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => xml("down", 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getBusPositions().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toBe("down");
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => xml("bad key", 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getRouteSchedule({ RouteID: "B30" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getBusPositions({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/BusPositions")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection in API keys", async () => {
    const { fetch } = mockFetch(() => xml("<BusPositionsResp/>"));
    const client = new OrchidClient({ fetch, apiKey: "evil\r\nX-Injected: 1", maxRetries: 0 });
    await expect(client.getBusPositions()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /BusPositions",
      "GET /RouteDetails",
      "GET /RouteSchedule",
      "GET /Routes",
      "GET /StopSchedule",
      "GET /Stops",
      "GET /json/jBusPositions",
      "GET /json/jRouteDetails",
      "GET /json/jRouteSchedule",
      "GET /json/jRoutes",
      "GET /json/jStopSchedule",
      "GET /json/jStops",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_bus_positions handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => xml(BUS_POSITIONS_XML));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_bus_positions");
    if (!tool) {
      throw new Error("get_bus_positions tool missing");
    }
    const result = await tool.handler({ RouteID: "70" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(BUS_POSITIONS_XML);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("RouteID")).toBe("70");
  });

  test("get_route_details rejects invalid input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => xml("bad key", 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_route_details", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_route_details", { RouteID: "B30" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("get_route_schedule handler forwards the variations flag", async () => {
    const { fetch, calls } = mockFetch(() => xml("<RouteScheduleInfo/>"));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_route_schedule", {
      RouteID: "B30",
      IncludingVariations: false,
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("IncludingVariations")).toBe("false");
  });

  test("json tools serialize the parsed payload into text content", async () => {
    const { fetch } = mockFetch(() => json({ Routes: [{ RouteID: "10A" }] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const routes = await server.callTool("get_json_routes", {});
    expect(routes.isError).toBeUndefined();
    expect(routes.content[0]?.text).toBe(JSON.stringify({ Routes: [{ RouteID: "10A" }] }));
    const stops = await server.callTool("get_json_stops", { Lat: "38.9", Lon: "-77.0" });
    expect(stops.isError).toBeUndefined();
  });

  test("get_stops and get_stop_schedule tools execute the SDK calls", async () => {
    const { fetch, calls } = mockFetch(() => xml("<StopsResp/>"));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const stops = await server.callTool("get_stops", { Lat: "38.9", Lon: "-77.0", Radius: "500" });
    expect(stops.isError).toBeUndefined();
    const schedule = await server.callTool("get_stop_schedule", { StopID: "1001195" });
    expect(schedule.isError).toBeUndefined();
    expect(new URL(calls[1]?.url ?? "").searchParams.get("StopID")).toBe("1001195");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => xml("")).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(12);
  });
});
