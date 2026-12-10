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
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["GET /co2/", "GET /co2/{date}/"]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual(["co2_list", "co2_read"]);
  });
});

describe("OrchidClient", () => {
  test("listCo2 forwards every query parameter", async () => {
    const payload = { count: 1, results: [{ ppm: "410.5", date: "2020-01-01" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const page = await client.listCo2({
      ppm: 410.5,
      date: "2020-01-01",
      dateRange: "2020-01-01,2020-12-31",
      ordering: "-date",
      page: 2,
      limit: 50,
    });
    expect(page).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/co2/");
    expect(url.searchParams.get("ppm")).toBe("410.5");
    expect(url.searchParams.get("date")).toBe("2020-01-01");
    expect(url.searchParams.get("date__range")).toBe("2020-01-01,2020-12-31");
    expect(url.searchParams.get("ordering")).toBe("-date");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("limit")).toBe("50");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ count: 0, results: [] }));
    const client = new OrchidClient({ fetch });
    await client.listCo2({ ordering: undefined, date: "" });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("getCo2 substitutes the date path parameter", async () => {
    const payload = { ppm: "400.1", date: "2019-06-01" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const measurement = await client.getCo2("2019-06-01");
    expect(measurement).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/co2/2019-06-01/");
  });

  test("getCo2 honours a negotiated Accept header", async () => {
    const { fetch, calls } = mockFetch(() => json({ ppm: "400.1", date: "2019-06-01" }));
    const client = new OrchidClient({ fetch });
    await client.getCo2("2019-06-01", { accept: "text/csv" });
    expect(calls[0]?.headers.get("Accept")).toBe("text/csv");
  });

  test("getCo2 rejects malformed dates before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getCo2("01/06/2019")).rejects.toThrow("Invalid date");
    expect(calls).toHaveLength(0);
  });

  test("sends basic auth credentials as an Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json({ count: 0, results: [] }));
    const client = new OrchidClient({ fetch, auth: { username: "user", password: "pass" } });
    await client.listCo2();
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("user:pass")}`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ detail: "slow down" }, 429, { "Retry-After": "0" }) : json({ count: 0, results: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listCo2()).resolves.toEqual({ count: 0, results: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listCo2().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ detail: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: "bad" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listCo2()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listCo2()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listCo2({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/co2/")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ count: 0, results: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.listCo2()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(["GET /co2/", "GET /co2/{date}/"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("co2_list handler executes the SDK call", async () => {
    const payload = { count: 1, results: [{ ppm: "410.5", date: "2020-01-01" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "co2_list");
    if (!tool) {
      throw new Error("co2_list tool missing");
    }
    const result = await tool.handler({ limit: 5, ordering: "date" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("limit")).toBe("5");
  });

  test("co2_read validates input and forwards the date", async () => {
    const { fetch, calls } = mockFetch(() => json({ ppm: "400.1", date: "2019-06-01" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("co2_read", { date: 5 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("co2_read", { date: "2019-06-01", accept: "text/csv" });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/co2/2019-06-01/");
  });

  test("co2_list handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ detail: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("co2_list", { page: 1 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
