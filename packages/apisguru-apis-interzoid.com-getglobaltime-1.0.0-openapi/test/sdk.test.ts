import { describe, expect, test } from "bun:test";
import { ApiError, GlobalTimeClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import { GetGlobalTimeInput, MCP_TOOLS, createGetGlobalTimeTool, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const SAMPLE = {
  Locale: "Seoul, KR",
  TimeStamp: "2024-05-05 13:08:42",
  Zone: "KST",
  Year: "2024",
  Month: "May",
  MonthNumber: "5",
  Day: "5",
  Weekday: "Sunday",
  Hour: "13",
  Minute: "8",
  Second: "42",
  CurrentDate: "05/05/2024",
  CurrentTime: "13:08:42",
  ClockTime: "1:08 PM",
  Code: "Success",
  Credits: "4821",
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({ url: String(input), method: init?.method ?? "GET" });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover GET /getglobaltime", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.path).toBe("/getglobaltime");
    expect(endpoint?.operationId).toBe("getglobaltime");

    const tool = MCP_TOOLS.find((entry) => entry.method === "GET" && entry.path === "/getglobaltime");
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("get_global_time")?.path).toBe("/getglobaltime");
  });
});

describe("GlobalTimeClient", () => {
  test("sends license and locale as query parameters", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getGlobalTime({ license: "abc123", locale: "Seoul" });

    expect(result.Locale).toBe("Seoul, KR");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe("/getglobaltime");
    expect(url.searchParams.get("license")).toBe("abc123");
    expect(url.searchParams.get("locale")).toBe("Seoul");
  });

  test("parses the full global time payload", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = new GlobalTimeClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.getGlobalTime({ license: "k", locale: "Spain" });

    expect(result.Zone).toBe("KST");
    expect(result.Weekday).toBe("Sunday");
    expect(result.ClockTime).toBe("1:08 PM");
    expect(result.Credits).toBe("4821");
    expect(mock.calls[0]?.url).toStartWith("https://example.test/getglobaltime?");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getGlobalTime({ license: "k", locale: "Tokyo" });

    expect(result.Locale).toBe("Seoul, KR");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getGlobalTime({ license: "k", locale: "Hanoi" });

    expect(result.CurrentTime).toBe("13:08:42");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "locale not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getGlobalTime({ license: "k", locale: "Nowhere" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError on a 403 invalid license", async () => {
    const mock = makeFetch([jsonResponse({ error: "invalid license" }, 403)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    try {
      await client.getGlobalTime({ license: "bad", locale: "Paris" });
      throw new Error("expected failure");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).status).toBe(403);
    }
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getGlobalTime({ license: "k", locale: "London" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects missing parameters before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getGlobalTime({ license: "", locale: "Paris" })).rejects.toThrow("license is required");
    await expect(client.getGlobalTime({ license: "k", locale: "" })).rejects.toThrow("locale is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF injection in configured headers", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nb" } });

    await expect(client.getGlobalTime({ license: "k", locale: "Paris" })).rejects.toThrow("CRLF");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_global_time handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createGetGlobalTimeTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ license: "k", locale: "Buenos Aires" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.Code).toBe("Success");
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("locale")).toBe("Buenos Aires");
  });

  test("get_global_time schema rejects an empty license", () => {
    const parsed = GetGlobalTimeInput.safeParse({ license: "", locale: "Paris" });
    expect(parsed.success).toBe(false);
  });

  test("get_global_time schema rejects unknown properties", () => {
    const parsed = GetGlobalTimeInput.safeParse({ license: "k", locale: "Paris", unexpected: true });
    expect(parsed.success).toBe(false);
  });
});
