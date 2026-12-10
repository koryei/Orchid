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

const DOCTOR = {
  full_name: "Ada Lovelace",
  first_name: "Ada",
  last_name: "Lovelace",
  specialty: "Cardiology",
  city: "San Francisco",
  state: "CA",
  latitude: 37.77,
  longitude: -122.41,
  distance: 1.2,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["GET /doctors"]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("doctors");
  });
});

describe("OrchidClient", () => {
  test("doctors decodes a JSON array and hits /doctors", async () => {
    const { fetch, calls } = mockFetch(() => json([DOCTOR]));
    const client = new OrchidClient({ fetch });
    const doctors = await client.doctors();
    expect(doctors).toHaveLength(1);
    expect(doctors[0]?.full_name).toBe("Ada Lovelace");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.medcorder.com/doctors");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("doctors forwards search, latitude, longitude and limit as query params", async () => {
    const { fetch, calls } = mockFetch(() => json([DOCTOR]));
    const client = createClient({ fetch });
    await client.doctors({ search: "cardio", latitude: 37.7, longitude: -122.4, limit: 10 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/doctors");
    expect(url.searchParams.get("search")).toBe("cardio");
    expect(url.searchParams.get("latitude")).toBe("37.7");
    expect(url.searchParams.get("longitude")).toBe("-122.4");
    expect(url.searchParams.get("limit")).toBe("10");
  });

  test("doctors clamps out-of-range coordinates and limit", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.doctors({ latitude: 100, longitude: -400, limit: 500 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("latitude")).toBe("90");
    expect(url.searchParams.get("longitude")).toBe("-180");
    expect(url.searchParams.get("limit")).toBe("50");
  });

  test("honours a custom base URL and merges custom headers", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({
      fetch,
      baseUrl: "https://example.test/api/",
      headers: { "X-Trace": "abc" },
    });
    await client.doctors({ search: "derm" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/doctors");
    expect(calls[0]?.headers.get("X-Trace")).toBe("abc");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([DOCTOR])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.doctors()).resolves.toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.doctors().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.doctors()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.doctors()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.doctors({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/doctors")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" }, maxRetries: 0 });
    await expect(client.doctors()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(["GET /doctors"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_nearby_doctors handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json([DOCTOR]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_nearby_doctors");
    if (!tool) {
      throw new Error("list_nearby_doctors tool missing");
    }
    const result = await tool.handler({ search: "cardio", limit: 5 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "[]")).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("limit")).toBe("5");
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("list_nearby_doctors", { limit: 0 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("list_nearby_doctors", { search: "x" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
