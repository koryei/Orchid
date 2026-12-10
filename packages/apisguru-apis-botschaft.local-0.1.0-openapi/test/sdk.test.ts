import { describe, expect, test } from "bun:test";
import { BotschaftApiError, BotschaftClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): BotschaftClient {
  return new BotschaftClient({
    baseUrl: "http://botschaft.local",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("BotschaftClient", () => {
  test("getConfig issues a GET on /config and returns the typed configuration", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { providers: { slack: {} }, topics: ["ops", "alerts"] })
    );
    const client = makeClient(fetch);
    const config = await client.getConfig();
    expect(config.topics).toEqual(["ops", "alerts"]);
    expect(config.providers).toEqual({ slack: {} });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("http://botschaft.local/config");
  });

  test("discordGet encodes query parameters, dropping undefined ones", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { ok: true }));
    const client = makeClient(fetch);
    const result = await client.discordGet({ channel: "#general", message: "hello world" });
    expect(result).toEqual({ ok: true });
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/discord");
    expect(url.searchParams.get("channel")).toBe("#general");
    expect(url.searchParams.get("message")).toBe("hello world");
    expect(url.searchParams.has("base64_message")).toBe(false);
  });

  test("discordPost sends a JSON body with the configured token header", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { delivered: true }));
    const client = new BotschaftClient({
      baseUrl: "http://botschaft.local",
      token: "secret-token",
      fetch,
      maxRetries: 0,
    });
    const result = await client.discordPost({ channel: "#general", message: "hi" });
    expect(result).toEqual({ delivered: true });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("authorization")).toBe("Bearer secret-token");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ channel: "#general", message: "hi" });
  });

  test("slackGet and slackPost hit /slack with the right verbs", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { sent: 1 }));
    const client = makeClient(fetch);
    await client.slackGet({ channel: "#dev", base64_message: "aGVsbG8=" });
    await client.slackPost({ channel: "#dev", message: "hello" });
    expect(calls.map((c) => c.method)).toEqual(["GET", "POST"]);
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual(["/slack", "/slack"]);
    expect(new URL(String(calls[0]?.url)).searchParams.get("base64_message")).toBe("aGVsbG8=");
    expect(JSON.parse(String(calls[1]?.body))).toEqual({ channel: "#dev", message: "hello" });
  });

  test("snsGet works with no parameters and snsPost forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { published: true }));
    const client = makeClient(fetch);
    await client.snsGet();
    await client.snsPost({ message: "fanout" });
    expect(calls[0]?.url).toBe("http://botschaft.local/sns");
    expect(calls[1]?.method).toBe("POST");
    expect(JSON.parse(String(calls[1]?.body))).toEqual({ message: "fanout" });
  });

  test("topicGet substitutes and percent-encodes the path parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { topic: "a b/c" }));
    const client = makeClient(fetch);
    const result = await client.topicGet({ topicName: "a b/c", message: "payload" });
    expect(result).toEqual({ topic: "a b/c" });
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/topic/a%20b%2Fc");
    expect(url.searchParams.get("message")).toBe("payload");
    expect(url.searchParams.has("topicName")).toBe(false);
  });

  test("twilioGet requires the destination number and twilioPost sends it in the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { queued: true }));
    const client = makeClient(fetch);
    await client.twilioGet({ to: "+15550000001", message: "ping" });
    await client.twilioPost({ to: "+15550000001", message: "pong" });
    expect(new URL(String(calls[0]?.url)).searchParams.get("to")).toBe("+15550000001");
    expect(JSON.parse(String(calls[1]?.body))).toEqual({ to: "+15550000001", message: "pong" });
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { detail: "unavailable" }) : jsonResponse(200, { topics: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const config = await client.getConfig();
    expect(config.topics).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { detail: "rate limited" }, { "Retry-After": "0" })
        : jsonResponse(200, { ok: true })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const result = await client.snsGet({ message: "later" });
    expect(result).toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("surfaces a BotschaftApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(422, { detail: [{ loc: ["query", "channel"], msg: "required", type: "value_error.missing" }] }));
    const client = makeClient(fetch);
    const err = await client.slackGet({ channel: "" }).catch((caught: unknown) => caught);
    expect(err instanceof BotschaftApiError).toBe(true);
    const apiError = err as BotschaftApiError;
    expect(apiError.status).toBe(422);
    expect(apiError.name).toBe("BotschaftApiError");
  });

  test("does not retry a non-retryable 404", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(404, { detail: "Not Found" }));
    const client = makeClient(fetch, { maxRetries: 3, baseDelayMs: 1 });
    await expect(client.getConfig()).rejects.toThrow();
    expect(calls).toHaveLength(1);
  });
});

describe("buildUrl", () => {
  test("joins the base URL with the API path", () => {
    expect(buildUrl("http://botschaft.local", "/config")).toBe("http://botschaft.local/config");
  });

  test("normalises trailing slashes on the base URL", () => {
    expect(buildUrl("http://botschaft.local/", "/sns")).toBe("http://botschaft.local/sns");
  });

  test("appends defined query parameters only", () => {
    const url = new URL(buildUrl("http://botschaft.local", "/slack", { channel: "#a", message: undefined }));
    expect(url.searchParams.get("channel")).toBe("#a");
    expect(url.searchParams.has("message")).toBe(false);
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/config")).toThrow();
  });

  test("rejects relative API paths", () => {
    expect(() => buildUrl("http://botschaft.local", "config")).toThrow();
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema, description and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("get_config handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { providers: {}, topics: ["t"] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_config", {}, client);
    expect(result).toEqual({ providers: {}, topics: ["t"] });
    expect(calls[0]?.url).toBe("http://botschaft.local/config");
  });

  test("twilio_post handler forwards the validated body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { queued: true }));
    const client = makeClient(fetch);
    await callMcpTool("twilio_post", { to: "+15550000002", message: "hey" }, client);
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ to: "+15550000002", message: "hey" });
  });

  test("topic_get handler maps topic_name onto the path parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { ok: true }));
    const client = makeClient(fetch);
    await callMcpTool("topic_get", { topic_name: "alerts", message: "boom" }, client);
    expect(new URL(String(calls[0]?.url)).pathname).toBe("/topic/alerts");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("discord_post");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ channel: "#a", extra: 1 }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ channel: "#a" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST"]).toContain(ep.method);
    }
  });
});
