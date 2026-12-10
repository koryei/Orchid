import { describe, expect, it } from "bun:test";
import {
  ApiError,
  EventsClient,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  callTool,
  createClient,
  createMcpServer,
  sendEventInputSchema,
} from "../src/index";
import type { BehavioralEventHttpCompletionRequest } from "../src/index";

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

const event: BehavioralEventHttpCompletionRequest = {
  eventName: "pe1234567_order_completed",
  email: "visitor@example.com",
  objectId: "512",
  occurredAt: "2024-05-01T12:00:00.000Z",
  properties: { order_value: "42.5", currency: "EUR" },
  utk: "user-token",
  uuid: "aeb5f871-7f07-4993-9211-075dc63e7cbf",
};

describe("SDK_ENDPOINTS parity", () => {
  it("declares every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual(["POST /events/v3/send"]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("post-/events/v3/send_send");
  });
});

describe("EventsClient", () => {
  it("posts a custom event with a JSON body and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ baseUrl: "https://api.hubapi.test", token: "hub-token", fetch });

    const result = await client.sendEvent(event);

    expect(result).toBeUndefined();
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe("https://api.hubapi.test/events/v3/send");
    expect(call?.headers.get("Authorization")).toBe("Bearer hub-token");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(event);
  });

  it("resolves the token from an async provider for every request", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    let issued = 0;
    const client = createClient({
      baseUrl: "https://api.hubapi.test",
      token: () => Promise.resolve(`token-${++issued}`),
      fetch,
    });

    await client.sendEvent({ eventName: "first" });
    await client.sendEvent({ eventName: "second" });

    expect(calls.map((c) => c.headers.get("Authorization"))).toEqual(["Bearer token-1", "Bearer token-2"]);
  });

  it("omits the Authorization header when no token is configured", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ baseUrl: "https://api.hubapi.test", fetch });

    await client.postEventsV3SendSend({ eventName: "no_auth" });

    expect(calls[0]?.headers.get("Authorization")).toBeNull();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ eventName: "no_auth" });
  });

  it("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1 ? new Response("{}", { status: 429, headers: { "Retry-After": "0" } }) : new Response(null, { status: 204 }),
    );
    const client = createClient({ baseUrl: "https://api.hubapi.test", fetch, baseDelayMs: 1 });

    await client.sendEvent(event);

    expect(calls).toHaveLength(2);
  });

  it("retries a 503 and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1 ? new Response(JSON.stringify({ message: "unavailable" }), { status: 503 }) : new Response(null, { status: 204 }),
    );
    const client = createClient({ baseUrl: "https://api.hubapi.test", fetch, baseDelayMs: 1 });

    await client.sendEvent(event);

    expect(calls).toHaveLength(2);
  });

  it("surfaces the API error message for a non-retryable failure", async () => {
    const body = {
      category: "VALIDATION_ERROR",
      correlationId: "aeb5f871-7f07-4993-9211-075dc63e7cbf",
      message: "Invalid input (details will vary based on the error)",
    };
    const { fetch, calls } = mockFetch(() => jsonResponse(body, { status: 400 }));
    const client = createClient({ baseUrl: "https://api.hubapi.test", fetch, baseDelayMs: 1 });

    const error = await client.sendEvent(event).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(400);
    expect((error as ApiError).message).toBe(body.message);
    expect((error as ApiError).body).toEqual(body);
    expect(calls).toHaveLength(1);
  });

  it("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not json", { status: 200 }));
    const client = createClient({ baseUrl: "https://api.hubapi.test", fetch });

    const error = await client.sendEvent(event).catch((err: unknown) => err);

    expect((error as Error).message).toContain("Malformed JSON response");
  });

  it("aborts a request that exceeds the timeout", async () => {
    const client = new EventsClient({
      baseUrl: "https://api.hubapi.test",
      fetch: hangingFetch,
      timeoutMs: 5,
      maxRetries: 0,
    });

    const error = await client.sendEvent(event).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).name).toBe("AbortError");
  });

  it("rejects unsafe base URLs and CRLF header injection", async () => {
    const ssrf = createClient({ baseUrl: "ftp://api.hubapi.test" });
    const ssrfError = await ssrf.sendEvent(event).catch((err: unknown) => err);
    expect((ssrfError as Error).message).toContain("Unsupported protocol");

    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const injected = createClient({
      baseUrl: "https://api.hubapi.test",
      headers: { "X-Trace": "ok\r\nX-Evil: 1" },
      fetch,
    });
    const headerError = await injected.sendEvent(event).catch((err: unknown) => err);
    expect((headerError as Error).message).toContain("CRLF");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP_TOOLS", () => {
  it("covers every endpoint with a strict schema and an executable handler", () => {
    const mcpKeys = MCP_TOOLS.map((t) => `${t.method} ${t.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(typeof tool.handler).toBe("function");
      expect(tool.operationId.length).toBeGreaterThan(0);
      expect(tool.description.length).toBeGreaterThan(0);
    }
  });

  it("validates the documented request body fields", () => {
    expect(sendEventInputSchema.safeParse({ eventName: "x" }).success).toBe(true);
    expect(sendEventInputSchema.safeParse({}).success).toBe(false);
    expect(sendEventInputSchema.safeParse({ eventName: "x", occurredAt: "not-a-date" }).success).toBe(false);
    expect(sendEventInputSchema.safeParse({ eventName: "x", properties: { a: 1 } }).success).toBe(false);
  });

  it("invokes the SDK through the tool handler", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ baseUrl: "https://api.hubapi.test", fetch });
    const server = createMcpServer(client);

    const result = await server.callTool("send_custom_event_completion", {
      eventName: "pe1234567_order_completed",
      email: "visitor@example.com",
      properties: { currency: "EUR" },
    });

    expect(result).toEqual({ sent: true, eventName: "pe1234567_order_completed" });
    expect(calls).toHaveLength(1);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      eventName: "pe1234567_order_completed",
      email: "visitor@example.com",
      properties: { currency: "EUR" },
    });
  });

  it("rejects invalid arguments before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ baseUrl: "https://api.hubapi.test", fetch });

    const error = await callTool(client, "send_custom_event_completion", { eventName: "" }).catch(
      (err: unknown) => err,
    );

    expect(error).toBeInstanceOf(Error);
    expect(calls).toHaveLength(0);
  });

  it("rejects unknown tool names", async () => {
    const client = createClient({ baseUrl: "https://api.hubapi.test" });
    const error = await callTool(client, "nope", {}).catch((err: unknown) => err);
    expect((error as Error).message).toBe("Unknown MCP tool: nope");
  });
});
