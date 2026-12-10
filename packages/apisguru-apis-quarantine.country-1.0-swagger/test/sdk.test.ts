import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ReportResponse,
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

const report = {
  name: "switzerland",
  active_cases: 12585,
  deaths: 895,
  recovered: 9800,
  total_cases: 23280,
  death_ratio: 0.0384,
  recovery_ratio: 0.4209,
};

const latestPayload: ReportResponse = {
  data: { summary: report, generated_on: 1_586_000_000 },
  status: 200,
  type: "collection",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /spots/day",
      "GET /spots/month",
      "GET /spots/week",
      "GET /spots/year",
      "GET /summary/latest",
      "GET /summary/region",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getSummaryLatest hits /summary/latest and decodes the report envelope", async () => {
    const { fetch, calls } = mockFetch(() => json(latestPayload));
    const client = new OrchidClient({ fetch });
    const result = await client.getSummaryLatest();
    expect(result).toEqual(latestPayload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.quarantine.country/api/v1/summary/latest");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getSummaryRegion forwards region and date as query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { summary: report } }));
    const client = createClient({ fetch, apiKey: "secret-key" });
    await client.getSummaryRegion({ region: "switzerland", date: "2020-04-09" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/summary/region");
    expect(url.searchParams.get("region")).toBe("switzerland");
    expect(url.searchParams.get("date")).toBe("2020-04-09");
    expect(url.searchParams.get("api_key")).toBe("secret-key");
  });

  test("spot chart helpers map to their own paths and omit an empty date", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: {}, status: 200, type: "stack" }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/v1/" });
    await client.getSpotsDay({ region: "italy" });
    await client.getSpotsMonth({ region: "italy", date: "2020-04-09" });
    await client.getSpotsWeek({ region: "italy" });
    await client.getSpotsYear({ region: "italy" });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/api/v1/spots/day",
      "/api/v1/spots/month",
      "/api/v1/spots/week",
      "/api/v1/spots/year",
    ]);
    expect(new URL(calls[0]?.url ?? "").searchParams.has("date")).toBe(false);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("date")).toBe("2020-04-09");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ data: {} })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getSummaryLatest()).resolves.toEqual({ data: {} });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getSpotsDay({ region: "italy" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 unknown-region responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unknown region" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getSummaryRegion({ region: "atlantis" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getSummaryLatest()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getSummaryLatest({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/summary/latest")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.getSummaryLatest()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /spots/day",
      "GET /spots/month",
      "GET /spots/week",
      "GET /spots/year",
      "GET /summary/latest",
      "GET /summary/region",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_summary_latest handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ data: { summary: report } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_summary_latest");
    if (!tool) {
      throw new Error("get_summary_latest tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ data: { summary: report } }));
  });

  test("region tools require a region and report HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unknown region" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_summary_region", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_summary_region", { region: "atlantis" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
