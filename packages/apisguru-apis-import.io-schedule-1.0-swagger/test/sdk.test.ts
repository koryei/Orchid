import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Schedule,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : null,
    });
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

const SAMPLE_SCHEDULE: Schedule = {
  extractorId: "00000000-0000-0000-0000-000000000000",
  interval: "15 * * * *",
  intervalData: { minutes: "15", time: "0", type: "cron" },
  nextRunAt: 1485448509727,
  ownerId: "owner-1",
  startTimestamp: 1485448509727,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /extractor",
      "POST /extractor",
      "DELETE /extractor/{extractorId}/",
      "GET /extractor/{extractorId}/",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listSchedules decodes a JSON array and hits /extractor", async () => {
    const { fetch, calls } = mockFetch(() => json([SAMPLE_SCHEDULE]));
    const client = new OrchidClient({ fetch, apiKey: "key-1" });
    const schedules = await client.listSchedules();
    expect(schedules).toEqual([SAMPLE_SCHEDULE]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://schedule.import.io");
    expect(url.pathname).toBe("/extractor");
    expect(url.searchParams.get("_apikey")).toBe("key-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createSchedule posts the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_SCHEDULE));
    const client = createClient({ fetch });
    const created = await client.createSchedule({ extractorId: "abc", interval: "15 * * * *" });
    expect(created).toEqual(SAMPLE_SCHEDULE);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ extractorId: "abc", interval: "15 * * * *" });
  });

  test("createSchedule rejects an empty extractorId before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_SCHEDULE));
    const client = new OrchidClient({ fetch });
    await expect(client.createSchedule({ extractorId: "", interval: "15 * * * *" })).rejects.toThrow(
      "extractorId and interval are required"
    );
    expect(calls).toHaveLength(0);
  });

  test("getSchedule encodes the path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_SCHEDULE));
    const client = new OrchidClient({ fetch });
    const schedule = await client.getSchedule("a/b c");
    expect(schedule).toEqual(SAMPLE_SCHEDULE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/extractor/a%2Fb%20c/");
    expect(calls[0]?.method).toBe("GET");
  });

  test("getSchedule rejects an empty extractor id", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_SCHEDULE));
    const client = new OrchidClient({ fetch });
    await expect(client.getSchedule("")).rejects.toThrow("Path parameter must not be empty");
    expect(calls).toHaveLength(0);
  });

  test("deleteSchedule issues DELETE and tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteSchedule("abc");
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/extractor/abc/");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([SAMPLE_SCHEDULE])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listSchedules()).resolves.toEqual([SAMPLE_SCHEDULE]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listSchedules().catch((err: unknown) => err);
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
    await expect(client.listSchedules()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listSchedules()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listSchedules({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/extractor")).toThrow("Unsupported protocol");
  });

  test("rejects header values containing CRLF", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.listSchedules()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /extractor",
      "POST /extractor",
      "GET /extractor/{extractorId}/",
      "DELETE /extractor/{extractorId}/",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_schedules handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([SAMPLE_SCHEDULE]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_schedules");
    if (!tool) {
      throw new Error("list_schedules tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify([SAMPLE_SCHEDULE]));
  });

  test("create_schedule handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_schedule", { extractorId: "abc" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_schedule", { extractorId: "abc", interval: "15 * * * *" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("get_extractor_schedule and delete_extractor_schedule handlers reach the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_SCHEDULE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const fetched = await server.callTool("get_extractor_schedule", { extractorId: "abc" });
    expect(fetched.isError).toBeUndefined();
    expect(fetched.content[0]?.text).toBe(JSON.stringify(SAMPLE_SCHEDULE));
    const deleted = await server.callTool("delete_extractor_schedule", { extractorId: "abc" });
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "DELETE"]);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
