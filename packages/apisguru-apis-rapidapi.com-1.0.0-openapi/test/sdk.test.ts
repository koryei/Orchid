import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MoonApiClient,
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

function text(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/plain" } });
}

const basicPayload = {
  days_until_next_full_moon: 4,
  days_until_next_new_moon: 18,
  phase_name: "Waxing gibbous",
  stage: "waxing",
};

const advancedPayload = {
  datestamp: "Thu, 01 Jun 2023 11:45:25 +0200",
  moon: { phase_name: "Waxing Gibbous", stage: "waxing", zodiac_sign: "Gemini" },
  moon_phases: { full_moon: { next: { days_ahead: 2 } } },
  sun: { day_length: "16:18" },
  timestamp: 1685612725,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /advanced",
      "GET /basic",
      "GET /calendar",
      "GET /emoji",
      "GET /plain-text",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.method === "GET" && entry.operationId.length > 0)).toBe(
      true
    );
  });
});

describe("MoonApiClient", () => {
  test("getBasicMoonPhaseData hits /basic and decodes the JSON summary", async () => {
    const { fetch, calls } = mockFetch(() => json(basicPayload));
    const client = new MoonApiClient({ fetch, apiKey: "test-key" });
    const result = await client.getBasicMoonPhaseData();
    expect(result.phase_name).toBe("Waxing gibbous");
    expect(result.days_until_next_full_moon).toBe(4);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://moon-phase.p.rapidapi.com/basic");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("X-Rapidapi-Key")).toBe("test-key");
  });

  test("getAdvancedMoonPhaseData forwards the filters query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(advancedPayload));
    const client = createClient({ fetch });
    const result = await client.getAdvancedMoonPhaseData({ filters: "moon.phase_name,moon.stage" });
    expect(result.moon?.phase_name).toBe("Waxing Gibbous");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/advanced");
    expect(url.searchParams.get("filters")).toBe("moon.phase_name,moon.stage");
  });

  test("getLunarCalendar and getEmojiOfMoonPhase decode plain text responses", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname === "/calendar" ? text("| Month | 1 |\n| --- | --- |") : text("🌔")
    );
    const client = new MoonApiClient({ fetch });
    const calendar = await client.getLunarCalendar();
    expect(calendar.startsWith("| Month |")).toBe(true);
    const emoji = await client.getEmojiOfMoonPhase();
    expect(emoji).toBe("🌔");
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual(["/calendar", "/emoji"]);
  });

  test("getPlainTextMoonPhaseData resolves through a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => text("Waxing Crescent"));
    const client = new MoonApiClient({ fetch, baseUrl: "https://example.test/api/" });
    const phase = await client.getPlainTextMoonPhaseData();
    expect(phase).toBe("Waxing Crescent");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/plain-text");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(basicPayload)
    );
    const client = new MoonApiClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getBasicMoonPhaseData();
    expect(result.stage).toBe("waxing");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new MoonApiClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getBasicMoonPhaseData().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new MoonApiClient({ fetch, maxRetries: 3 });
    await expect(client.getEmojiOfMoonPhase()).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new MoonApiClient({ fetch, maxRetries: 0 });
    await expect(client.getAdvancedMoonPhaseData()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols and rejects CRLF header injection", async () => {
    expect(() => new MoonApiClient({ baseUrl: "ftp://example.test" }).buildUrl("/basic")).toThrow(
      "Unsupported protocol"
    );
    const client = new MoonApiClient({
      fetch: mockFetch(() => json(basicPayload)).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.getBasicMoonPhaseData()).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new MoonApiClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getBasicMoonPhaseData({ signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("basic tool handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(basicPayload));
    const tools = createMcpTools(new MoonApiClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_basic_moon_phase_data");
    if (!tool) {
      throw new Error("get_basic_moon_phase_data tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("Waxing gibbous");
  });

  test("advanced tool validates filters and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new MoonApiClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_advanced_moon_phase_data", { filters: "../secret" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("get_advanced_moon_phase_data", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("calendar tool returns markdown and unknown tools return an error result", async () => {
    const { fetch } = mockFetch(() => text("| Month | 1 |"));
    const server = createMcpServer(new MoonApiClient({ fetch }));
    const calendar = await server.callTool("get_lunar_calendar", { filters: "moon.stage" });
    expect(calendar.isError).toBeUndefined();
    expect(calendar.content[0]?.text).toBe("| Month | 1 |");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-rapidapi.com-1.0.0-openapi");
  });
});
