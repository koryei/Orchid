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

const board = {
  boards: [
    {
      name: "ICE 574",
      type: "ICE",
      boardId: "12345",
      stopId: "8000105",
      stopName: "Frankfurt(Main)Hbf",
      dateTime: "2017-04-01T10:30:00",
      origin: "Berlin Hbf",
      track: "7",
      detailsId: "journey-1",
    },
  ],
};

const journey = {
  train_locs: [
    {
      stopId: "8000105",
      stopName: "Frankfurt(Main)Hbf",
      lat: 50.107149,
      lon: 8.663785,
      arrTime: "2017-04-01T10:28:00",
      depTime: "2017-04-01T10:30:00",
      train: "ICE 574",
      type: "ICE",
      operator: "DB Fernverkehr",
    },
  ],
};

const locations = {
  locations: [{ id: "8000105", lat: 50.107149, lon: 8.663785, name: "Frankfurt(Main)Hbf" }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /arrivalBoard/{id}",
      "GET /departureBoard/{id}",
      "GET /journeyDetails/{id}",
      "GET /location/{name}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getArrivalBoard encodes the path id and sends the date query", async () => {
    const { fetch, calls } = mockFetch(() => json(board));
    const client = new OrchidClient({ fetch });
    const result = await client.getArrivalBoard({ id: "8000105", date: "2017-04-01T10:30" });
    expect(result).toEqual(board);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.deutschebahn.com");
    expect(url.pathname).toBe("/freeplan/v1/arrivalBoard/8000105");
    expect(url.searchParams.get("date")).toBe("2017-04-01T10:30");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getDepartureBoard percent-encodes the id and forwards the date", async () => {
    const { fetch, calls } = mockFetch(() => json(board));
    const client = createClient({ fetch });
    await client.getDepartureBoard({ id: "8000105/ü", date: "2017-04-01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/freeplan/v1/departureBoard/8000105%2F%C3%BC");
    expect(url.searchParams.get("date")).toBe("2017-04-01");
  });

  test("getJourneyDetails returns the train locations of a journey", async () => {
    const { fetch, calls } = mockFetch(() => json(journey));
    const client = new OrchidClient({ fetch });
    const result = await client.getJourneyDetails({ id: "journey-1" });
    expect(result.train_locs).toHaveLength(1);
    expect(result.train_locs[0]?.stopName).toBe("Frankfurt(Main)Hbf");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/freeplan/v1/journeyDetails/journey-1");
    expect(new URL(calls[0]?.url ?? "").search).toBe("");
  });

  test("getLocation resolves names and adds the bearer token when configured", async () => {
    const { fetch, calls } = mockFetch(() => json(locations));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.getLocation({ name: "Frankfurt(Main)Hbf" });
    expect(result.locations[0]?.id).toBe("8000105");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/freeplan/v1/location/Frankfurt(Main)Hbf"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: 429, message: "slow down" }, 429, { "Retry-After": "0" }) : json(locations)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getLocation({ name: "FF" })).resolves.toEqual(locations);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getJourneyDetails({ id: "j1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad date" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getArrivalBoard({ id: "1", date: "2017-04-01" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getLocation({ name: "FF" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getLocation({ name: "FF" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/location/FF")).toThrow("Unsupported protocol");
    expect(() => OrchidClient.fillPath("/location/{name}", {})).toThrow("Missing path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(locations));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "value\r\nInjected: 1" } });
    await expect(client.getLocation({ name: "FF" })).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /arrivalBoard/{id}",
      "GET /departureBoard/{id}",
      "GET /journeyDetails/{id}",
      "GET /location/{name}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_location handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(locations));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_location");
    if (!tool) {
      throw new Error("get_location tool missing");
    }
    const result = await tool.handler({ name: "Frankfurt" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(locations));
  });

  test("get_arrival_board validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 400, message: "bad date" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_arrival_board", { id: "1", date: "not-a-date" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_arrival_board", { id: "1", date: "2017-04-01" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("departure board and journey details handlers return data", async () => {
    const { fetch } = mockFetch((url) => (url.pathname.includes("departureBoard") ? json(board) : json(journey)));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const departure = await server.callTool("get_departure_board", {
      id: "8000105",
      date: "2017-04-01T10:30",
    });
    expect(departure.isError).toBeUndefined();
    expect(departure.content[0]?.text).toBe(JSON.stringify(board));
    const details = await server.callTool("get_journey_details", { id: "journey-1" });
    expect(details.isError).toBeUndefined();
    expect(details.content[0]?.text).toBe(JSON.stringify(journey));
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(locations)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
