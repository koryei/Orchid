import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DepartureBoardClient,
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

const boardPayload = {
  generatedAt: "2024-05-01T10:00:00Z",
  locationName: "London Kings Cross",
  crs: "KGX",
  trainServices: [{ serviceID: "abc123", std: "10:05", platform: "3" }],
  busServices: [],
  ferryServices: [],
};

const detailsPayload = {
  serviceID: "qsec4O8LW7k8ITcOt_ir4Q--",
  origin: [{ locationName: "London Kings Cross", crs: "KGX" }],
  destination: [{ locationName: "Edinburgh", crs: "EDB" }],
  callingPoints: [{ locationName: "Peterborough", crs: "PBO", st: "11:00" }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /getArrivalsAndDeparturesByCRS/{CRS}",
      "GET /getArrivalsByCRS/{CRS}",
      "GET /getDeparturesByCRS/{CRS}",
      "GET /getFastestDeparturesByCRS/{CRS}",
      "GET /getNextDeparturesByCRS/{CRS}",
      "GET /getServiceDetailsByID/{serviceID}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("DepartureBoardClient", () => {
  test("getDeparturesByCRS builds the documented path and forwards board params", async () => {
    const { fetch, calls } = mockFetch(() => json(boardPayload));
    const client = new DepartureBoardClient({ fetch });
    const board = await client.getDeparturesByCRS("KGX", {
      apiKey: "key-1",
      numServices: 5,
      timeOffset: 10,
      timeWindow: 60,
      serviceDetails: false,
      filterStation: "PAD",
    });
    expect(board.crs).toBe("KGX");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.departureboard.io");
    expect(url.pathname).toBe("/api/v2.0/getDeparturesByCRS/KGX");
    expect(url.searchParams.get("apiKey")).toBe("key-1");
    expect(url.searchParams.get("numServices")).toBe("5");
    expect(url.searchParams.get("timeOffset")).toBe("10");
    expect(url.searchParams.get("timeWindow")).toBe("60");
    expect(url.searchParams.get("serviceDetails")).toBe("false");
    expect(url.searchParams.get("filterStation")).toBe("PAD");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getArrivalsByCRS and getArrivalsAndDeparturesByCRS hit their own paths", async () => {
    const { fetch, calls } = mockFetch(() => json(boardPayload));
    const client = createClient({ fetch });
    await client.getArrivalsByCRS("PAD", { apiKey: "k" });
    await client.getArrivalsAndDeparturesByCRS("EDB", { apiKey: "k", filterStation: "KGX", filterType: "from" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v2.0/getArrivalsByCRS/PAD");
    const second = new URL(calls[1]?.url ?? "");
    expect(second.pathname).toBe("/api/v2.0/getArrivalsAndDeparturesByCRS/EDB");
    expect(second.searchParams.get("filterStation")).toBe("KGX");
    expect(second.searchParams.get("filterType")).toBe("from");
  });

  test("getFastestDeparturesByCRS and getNextDeparturesByCRS require a filterList", async () => {
    const { fetch, calls } = mockFetch(() => json(boardPayload));
    const client = new DepartureBoardClient({ fetch });
    await client.getFastestDeparturesByCRS("KGX", { apiKey: "k", filterList: "HAY,EAL,PAD" });
    await client.getNextDeparturesByCRS("KGX", { apiKey: "k", filterList: "EDB", timeWindow: 30 });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("filterList")).toBe("HAY,EAL,PAD");
    const second = new URL(calls[1]?.url ?? "");
    expect(second.pathname).toBe("/api/v2.0/getNextDeparturesByCRS/KGX");
    expect(second.searchParams.get("timeWindow")).toBe("30");
    expect(() => client.getFastestDeparturesByCRS("KGX", { apiKey: "k", filterList: "" })).toThrow(
      "filterList must contain at least one CRS code"
    );
  });

  test("getServiceDetailsByID encodes the URL-safe service ID", async () => {
    const { fetch, calls } = mockFetch(() => json(detailsPayload));
    const client = new DepartureBoardClient({ fetch, baseUrl: "https://example.test/api/v2.0" });
    const details = await client.getServiceDetailsByID("qsec4O8LW7k8ITcOt_ir4Q--", { apiKey: "k" });
    expect(details.serviceID).toBe("qsec4O8LW7k8ITcOt_ir4Q--");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v2.0/getServiceDetailsByID/qsec4O8LW7k8ITcOt_ir4Q--");
    expect(url.searchParams.get("apiKey")).toBe("k");
  });

  test("omits undefined query parameters and validates path params", async () => {
    const { fetch, calls } = mockFetch(() => json(boardPayload));
    const client = new DepartureBoardClient({ fetch });
    await client.getDeparturesByCRS("kgx", { apiKey: "k", numServices: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v2.0/getDeparturesByCRS/KGX");
    expect([...url.searchParams.keys()]).toEqual(["apiKey"]);
    expect(() => client.getDeparturesByCRS("TOOLONG", { apiKey: "k" })).toThrow("CRS must be a 3 character");
    expect(() => client.getDeparturesByCRS("../etc", { apiKey: "k" })).toThrow("Unsafe path parameter");
    expect(() => client.getServiceDetailsByID("a/b", { apiKey: "k" })).toThrow("Unsafe path parameter");
    expect(() => client.getDeparturesByCRS("KGX", { apiKey: "k", timeOffset: 500 })).toThrow(
      "timeOffset must be an integer between -239 and 119"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(boardPayload)
    );
    const client = new DepartureBoardClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getArrivalsByCRS("KGX", { apiKey: "k" })).resolves.toEqual(boardPayload);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new DepartureBoardClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getDeparturesByCRS("KGX", { apiKey: "k" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 401, message: "bad key" }, 401));
    const client = new DepartureBoardClient({ fetch, maxRetries: 3 });
    await expect(client.getArrivalsByCRS("KGX", { apiKey: "bad" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new DepartureBoardClient({ fetch, maxRetries: 0 });
    await expect(client.getDeparturesByCRS("KGX", { apiKey: "k" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new DepartureBoardClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getArrivalsByCRS("KGX", { apiKey: "k" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    expect(() => new DepartureBoardClient({ baseUrl: "ftp://example.test" }).buildUrl("/getArrivalsByCRS/KGX")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json(boardPayload));
    const client = new DepartureBoardClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getArrivalsByCRS("KGX", { apiKey: "k" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /getArrivalsAndDeparturesByCRS/{CRS}",
      "GET /getArrivalsByCRS/{CRS}",
      "GET /getDeparturesByCRS/{CRS}",
      "GET /getFastestDeparturesByCRS/{CRS}",
      "GET /getNextDeparturesByCRS/{CRS}",
      "GET /getServiceDetailsByID/{serviceID}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_departures_by_crs handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(boardPayload));
    const tools = createMcpTools(new DepartureBoardClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_departures_by_crs");
    if (!tool) {
      throw new Error("get_departures_by_crs tool missing");
    }
    const result = await tool.handler({ crs: "KGX", apiKey: "k", numServices: 3 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").crs).toBe("KGX");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("numServices")).toBe("3");
  });

  test("get_service_details_by_id validates input and forwards the service ID", async () => {
    const { fetch, calls } = mockFetch(() => json(detailsPayload));
    const server = createMcpServer(new DepartureBoardClient({ fetch }));
    const invalid = await server.callTool("get_service_details_by_id", { serviceID: 5 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_service_details_by_id", { serviceID: "abc-def", apiKey: "k" });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v2.0/getServiceDetailsByID/abc-def");
  });

  test("get_next_departures_by_crs reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 500, message: "boom" }, 500));
    const server = createMcpServer(new DepartureBoardClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_next_departures_by_crs", { crs: "KGX", apiKey: "k", filterList: "EDB" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new DepartureBoardClient({ fetch: mockFetch(() => json(boardPayload)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
