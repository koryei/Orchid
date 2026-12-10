import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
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

const station: Station = {
  abbrev: "BLS",
  name: "Berlin-Lichtenberg",
  short: "Bln-Lichtbg",
  id: 1234,
  UIC: "8011111",
  RB: 3,
  borderStation: false,
  timeTableRelevant: true,
  status: "in use",
  type: "Bf",
  validFrom: "2000-01-01",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /betriebsstellen",
      "GET /betriebsstellen/{abbrev}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getBetriebsstellen sends the name filter as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json([station]));
    const client = new OrchidClient({ fetch });
    const result = await client.getBetriebsstellen({ name: "Berlin" });
    expect(result).toEqual([station]);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.deutschebahn.com");
    expect(url.pathname).toBe("/betriebsstellen/v1/betriebsstellen");
    expect(url.searchParams.get("name")).toBe("Berlin");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getBetriebsstellen omits the query when no name is given", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = createClient({ fetch });
    await expect(client.getBetriebsstellen()).resolves.toEqual([]);
    expect(new URL(calls[0]?.url ?? "").search).toBe("");
  });

  test("getBetriebsstelleByAbbrev interpolates and encodes the path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(station));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/betriebsstellen/v1/" });
    const result = await client.getBetriebsstelleByAbbrev("BLS");
    expect(result).toEqual(station);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/betriebsstellen/v1/betriebsstellen/BLS");

    await client.getBetriebsstelleByAbbrev("A/B C");
    const encoded = new URL(calls[1]?.url ?? "");
    expect(encoded.pathname).toBe("/betriebsstellen/v1/betriebsstellen/A%2FB%20C");
  });

  test("sends a Bearer token when configured", async () => {
    const { fetch, calls } = mockFetch(() => json(station));
    const client = new OrchidClient({ fetch, token: "abc123" });
    await client.getBetriebsstelleByAbbrev("BLS");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer abc123");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([station])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getBetriebsstellen()).resolves.toEqual([station]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getBetriebsstellen().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getBetriebsstelleByAbbrev("XXXX")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getBetriebsstellen()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getBetriebsstellen({}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/betriebsstellen")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection before dispatching a request", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const injected = new OrchidClient({
      fetch,
      headers: { "X-Test": "a\r\nX-Evil: 1" },
      maxRetries: 0,
    });
    await expect(injected.getBetriebsstellen()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /betriebsstellen", "GET /betriebsstellen/{abbrev}"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_betriebsstellen handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json([station]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_betriebsstellen");
    if (!tool) {
      throw new Error("list_betriebsstellen tool missing");
    }
    const result = await tool.handler({ name: "Berlin" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "[]")).toEqual([station]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("name")).toBe("Berlin");
  });

  test("get_betriebsstelle handler hits the detail path", async () => {
    const { fetch, calls } = mockFetch(() => json(station));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_betriebsstelle");
    if (!tool) {
      throw new Error("get_betriebsstelle tool missing");
    }
    const result = await tool.handler({ abbrev: "BLS" });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/betriebsstellen/v1/betriebsstellen/BLS");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("list_betriebsstellen", { name: "ab" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("list_betriebsstellen", { name: "Berlin" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
