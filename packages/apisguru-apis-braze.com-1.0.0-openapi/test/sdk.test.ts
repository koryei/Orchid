import { describe, expect, it } from "bun:test";
import {
  ApiError,
  BrazeClient,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  callTool,
  createClient,
  createMcpServer,
  scheduleCanvasSchema,
} from "../src/index";

interface Recorded {
  method: string;
  url: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (req: Recorded, call: number) => Response | Promise<Response>;

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
    ...init,
  });
}

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const req: Recorded = {
      method: init?.method ?? "GET",
      url: String(input),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(req);
    return responder(req, calls.length);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
  new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => {
      reject(new DOMException("Aborted", "AbortError"));
    });
  })) as typeof globalThis.fetch;

describe("SDK_ENDPOINTS parity", () => {
  it("declares every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(31);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /campaigns/data_series");
    expect(keys).toContain("POST /canvas/trigger/schedule/create");
    expect(keys).toContain("GET /templates/email/list");
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("BrazeClient", () => {
  it("sends query parameters and the bearer token to /campaigns/data_series", async () => {
    const { fetch, calls } = mockFetch(() =>
      jsonResponse({ message: "success", data: [{ time: "2020-06-28T00:00:00Z", conversions: 3 }] }),
    );
    const client = createClient({ baseUrl: "https://rest.example.test", token: "api-key", fetch });

    const response = await client.campaignAnalytics({ campaign_id: "camp-1", length: 7 });

    expect(response.data?.[0]?.conversions).toBe(3);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url).toBe("https://rest.example.test/campaigns/data_series?campaign_id=camp-1&length=7");
    expect(call?.headers.get("Authorization")).toBe("Bearer api-key");
    expect(call?.headers.get("Accept")).toBe("application/json");
  });

  it("encodes bracketed query parameter names", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ message: "success", campaigns: [] }));
    const client = createClient({ baseUrl: "https://rest.example.test", fetch });

    await client.campaignList({ "last_edit.time[gt]": "2020-06-28T23:59:59-5:00", page: 1 });

    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("last_edit.time[gt]")).toBe("2020-06-28T23:59:59-5:00");
    expect(url.searchParams.get("page")).toBe("1");
  });

  it("posts the scheduling body to /canvas/trigger/schedule/create", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ message: "success", schedule_id: "sched-1" }));
    const client = new BrazeClient({ baseUrl: "https://rest.example.test", token: "api-key", fetch });

    const response = await client.scheduleApiTriggeredCanvases({
      canvas_id: "canvas-1",
      recipients: [{ external_user_id: "user-1" }],
      schedule: { time: "2024-01-01T00:00:00Z" },
    });

    expect(response.schedule_id).toBe("sched-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://rest.example.test/canvas/trigger/schedule/create");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      canvas_id: "canvas-1",
      recipients: [{ external_user_id: "user-1" }],
      schedule: { time: "2024-01-01T00:00:00Z" },
    });
  });

  it("awaits an async token provider for each request", async () => {
    let issued = 0;
    const { fetch, calls } = mockFetch(() => jsonResponse({ message: "success", events: ["A"] }));
    const client = new BrazeClient({
      baseUrl: "https://rest.example.test",
      token: async () => {
        issued += 1;
        return `token-${issued}`;
      },
      fetch,
    });

    await client.customEventsList({ page: 0 });
    await client.customEventsList({ page: 1 });

    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  it("retries 503 then succeeds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1
        ? new Response(JSON.stringify({ message: "unavailable" }), { status: 503 })
        : jsonResponse({ message: "success", data: [{ time: "t", size: 12 }] }),
    );
    const client = createClient({ baseUrl: "https://rest.example.test", fetch, baseDelayMs: 1 });

    const response = await client.segmentAnalytics({ segment_id: "seg-1", length: 14 });

    expect(response.data?.[0]?.size).toBe(12);
    expect(calls).toHaveLength(2);
    expect(calls[0]?.url).toBe("https://rest.example.test/segments/data_series?segment_id=seg-1&length=14");
  });

  it("honours Retry-After on 429 and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1
        ? new Response("{}", { status: 429, headers: { "Retry-After": "0" } })
        : jsonResponse({ message: "success", count: 1, templates: [] }),
    );
    const client = createClient({ baseUrl: "https://rest.example.test", fetch, baseDelayMs: 1 });

    const response = await client.listAvailableEmailTemplates({ limit: 1 });

    expect(response.count).toBe(1);
    expect(calls).toHaveLength(2);
  });

  it("surfaces the API error message for non-retryable failures", async () => {
    const { fetch, calls } = mockFetch(() =>
      new Response(JSON.stringify({ message: "Invalid API key" }), { status: 401 }),
    );
    const client = createClient({ baseUrl: "https://rest.example.test", fetch, baseDelayMs: 1 });

    const error = await client.segmentList({ page: 0 }).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(401);
    expect((error as ApiError).message).toBe("Invalid API key");
    expect(calls).toHaveLength(1);
  });

  it("aborts a request that exceeds the timeout", async () => {
    const client = createClient({
      baseUrl: "https://rest.example.test",
      fetch: hangingFetch,
      timeoutMs: 5,
      maxRetries: 0,
    });

    const error = await client.canvasList().catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).name).toBe("AbortError");
  });

  it("rejects unsafe base URLs (SSRF guard)", async () => {
    const client = createClient({ baseUrl: "ftp://rest.example.test" });

    const error = await client.segmentList().catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("Unsupported protocol");
  });

  it("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => jsonResponse({}));
    const client = createClient({
      baseUrl: "https://rest.example.test",
      fetch,
      headers: { "X-Trace": "abc\r\nX-Injected: 1" },
    });

    const error = await client.segmentList().catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("CRLF");
  });
});

describe("MCP_TOOLS", () => {
  it("covers every endpoint with a strict schema and handler", () => {
    const mcpKeys = MCP_TOOLS.map((t) => `${t.method} ${t.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
  });

  it("invokes the SDK through a tool handler", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ message: "success", events: ["purchase"] }));
    const client = createClient({ baseUrl: "https://rest.example.test", fetch });
    const server = createMcpServer(client);

    const result = await server.callTool("custom_events_list", { page: 2 });

    expect(result).toEqual({ message: "success", events: ["purchase"] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://rest.example.test/events/list?page=2");
  });

  it("posts a validated scheduling body through the tool handler", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ message: "success", schedule_id: "sched-9" }));
    const client = createClient({ baseUrl: "https://rest.example.test", fetch });

    const result = await callTool(client, "schedule_api_triggered_canvas", {
      canvas_id: "canvas-9",
      broadcast: true,
      schedule: { at_optimal_time: true },
    });

    expect(result).toEqual({ message: "success", schedule_id: "sched-9" });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      canvas_id: "canvas-9",
      broadcast: true,
      schedule: { at_optimal_time: true },
    });
  });

  it("rejects invalid arguments before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: "https://rest.example.test", fetch });

    const error = await callTool(client, "campaign_analytics", { length: 5000 }).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect(calls).toHaveLength(0);
  });

  it("rejects unknown tool names", async () => {
    const client = createClient({ baseUrl: "https://rest.example.test" });
    const error = await callTool(client, "nope", {}).catch((err: unknown) => err);
    expect((error as Error).message).toBe("Unknown MCP tool: nope");
  });

  it("validates the scheduling schema strictly", () => {
    expect(scheduleCanvasSchema.safeParse({ canvas_id: "c1" }).success).toBe(true);
    expect(scheduleCanvasSchema.safeParse({ canvas_id: "c1", schedule: { time: "2024-01-01T00:00:00Z" } }).success).toBe(
      true,
    );
    expect(scheduleCanvasSchema.safeParse({ canvas_id: "" }).success).toBe(false);
    expect(scheduleCanvasSchema.safeParse({ canvas_id: "c1", unknown_field: 1 }).success).toBe(false);
  });
});
