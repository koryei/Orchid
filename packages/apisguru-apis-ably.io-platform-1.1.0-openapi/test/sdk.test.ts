import { describe, expect, test } from "bun:test";
import {
  AblyPlatformClient,
  ApiError,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext } from "../src/mcp.js";

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(responses: MockResponse[]): { fetch: FetchLike; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(next.body ?? "", {
      status: next.status ?? 200,
      headers: next.headers ?? { "content-type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

describe("SDK endpoint manifest", () => {
  test("declares 22 unique operations with no duplicates", () => {
    expect(SDK_ENDPOINTS.length).toBe(22);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(22);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("AblyPlatformClient", () => {
  test("lists channels with query parameters and parses JSON", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify([{ channelId: "alpha" }, { channelId: "beta" }]) },
    ]);
    const client = createClient({ baseUrl: "https://sandbox.ably.test", fetch });
    const channels = await client.getMetadataOfAllChannels({ limit: 2, prefix: "al", by: "value" });
    expect(channels.length).toBe(2);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/channels");
    expect(url.searchParams.get("limit")).toBe("2");
    expect(url.searchParams.get("prefix")).toBe("al");
    expect(url.searchParams.get("by")).toBe("value");
  });

  test("publishes a message with a JSON body and returns the message id", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ channel: "chat", messageId: "m1" }) }]);
    const client = new AblyPlatformClient({ baseUrl: "https://sandbox.ably.test", fetch });
    const result = await client.publishMessagesToChannel("chat", { name: "greeting", data: "hello" });
    expect(result.messageId).toBe("m1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "greeting", data: "hello" });
  });

  test("encodes path parameters and rejects traversal attempts", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ channelId: "a b" }) }]);
    const client = createClient({ baseUrl: "https://sandbox.ably.test", fetch });
    await client.getMetadataOfChannel("a b");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/channels/a%20b");
    expect(() => buildUrl("https://sandbox.ably.test", "/channels/{channel_id}", { channel_id: "../admin" })).toThrow();
  });

  test("retries 503 responses and then succeeds", async () => {
    const { fetch, calls } = mockFetch([
      { status: 503, body: "unavailable" },
      { body: JSON.stringify([1, 2, 3]) },
    ]);
    const client = createClient({ baseUrl: "https://sandbox.ably.test", fetch, baseDelayMs: 1 });
    const time = await client.getTime();
    expect(time).toEqual([1, 2, 3]);
    expect(calls.length).toBe(2);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const { fetch } = mockFetch([{ status: 404, body: JSON.stringify({ code: 40400, message: "not found" }) }]);
    const client = createClient({ baseUrl: "https://sandbox.ably.test", fetch, baseDelayMs: 1 });
    const failure = client.getMetadataOfChannel("missing");
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      expect((error as ApiError).status).toBe(404);
    }
  });

  test("sends basic auth derived from the api key and version header", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ token: "t" }) }]);
    const client = createClient({
      baseUrl: "https://sandbox.ably.test",
      fetch,
      apiKey: "app.key:secret",
      version: "1.1",
    });
    await client.getMetadataOfChannel("chat");
    expect(calls[0]?.headers.get("authorization")).toBe(`Basic ${btoa("app.key:secret")}`);
    expect(calls[0]?.headers.get("x-ably-version")).toBe("1.1");
  });

  test("rejects CRLF header injection", () => {
    expect(() => createClient({ token: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
  });

  test("requests an access token with the token request body", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ token: "tok", expires: 1000, keyName: "app.key" }) },
    ]);
    const client = createClient({ baseUrl: "https://sandbox.ably.test", fetch });
    const details = await client.requestAccessToken("app.key", {
      keyName: "app.key",
      capability: { chat: ["publish"] },
      timestamp: 1,
      nonce: "0123456789abcdef",
    });
    expect(details.token).toBe("tok");
    expect(calls[0]?.url.endsWith("/keys/app.key/requestToken")).toBe(true);
  });

  test("handles device registration CRUD verbs", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ id: "d1" }) },
      { body: JSON.stringify({ id: "d1", clientId: "c1" }) },
      { body: JSON.stringify({ id: "d1", clientId: "c1" }) },
      { body: "" },
    ]);
    const client = createClient({ baseUrl: "https://sandbox.ably.test", fetch });
    await client.registerPushDevice({ id: "d1" });
    await client.patchPushDeviceDetails("d1", { clientId: "c1" });
    await client.putPushDeviceDetails("d1", { clientId: "c1" });
    await client.unregisterPushDevice("d1");
    expect(calls.map((call) => call.method)).toEqual(["POST", "PATCH", "PUT", "DELETE"]);
    expect(calls[3]?.url.endsWith("/push/deviceRegistrations/d1")).toBe(true);
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({
      baseUrl: "https://sandbox.ably.test",
      fetch: hanging,
      timeoutMs: 5,
      maxRetries: 0,
    });
    await expect(client.getTime()).rejects.toThrow();
  });

  test("appends the requested response format", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify([]) }]);
    const client = createClient({ baseUrl: "https://sandbox.ably.test", fetch, format: "msgpack" });
    await client.getChannelsWithPushSubscribers();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("format")).toBe("msgpack");
  });
});

describe("MCP server tools", () => {
  test("exposes one tool per endpoint with strict schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
  });

  test("invokes the SDK client through a tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ channelId: "chat", region: "eu" }) }]);
    const context = createToolContext({ baseUrl: "https://sandbox.ably.test", fetch });
    const result = await callTool("ably_getMetadataOfChannel", { channelId: "chat" }, context);
    expect(result).toEqual({ channelId: "chat", region: "eu" });
    expect(calls[0]?.url.endsWith("/channels/chat")).toBe(true);
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({
      baseUrl: "https://sandbox.ably.test",
      fetch: mockFetch([{ body: "{}" }]).fetch,
    });
    await expect(callTool("ably_missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(callTool("ably_getMetadataOfChannel", { channelId: "" }, context)).rejects.toThrow();
    await expect(callTool("ably_getTime", { extra: 1 }, context)).rejects.toThrow();
  });

  test("publishes a push notification through the tool registry", async () => {
    const { fetch, calls } = mockFetch([{ body: "" }]);
    const context = createToolContext({ baseUrl: "https://sandbox.ably.test", fetch });
    await callTool(
      "ably_publishPushNotificationToDevices",
      { recipient: { clientId: "c1", transportType: "fcm" }, push: { notification: { title: "hi" } } },
      context
    );
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.endsWith("/push/publish")).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}").recipient.clientId).toBe("c1");
  });
});
