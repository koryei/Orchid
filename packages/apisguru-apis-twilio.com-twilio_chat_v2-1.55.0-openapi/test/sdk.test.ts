import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  TwilioChatClient,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const serviceSid = "IS00000000000000000000000000000001";
const channelSid = "CH00000000000000000000000000000002";
const userSid = "US00000000000000000000000000000003";
const messageSid = "IM00000000000000000000000000000004";

const sampleService = {
  sid: serviceSid,
  friendly_name: "Acme Chat",
  date_created: "2024-01-01T00:00:00Z",
};

const sampleChannel = {
  sid: channelSid,
  service_sid: serviceSid,
  friendly_name: "General",
  unique_name: "general",
};

const sampleMessage = {
  sid: messageSid,
  service_sid: serviceSid,
  channel_sid: channelSid,
  body: "hello",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(54);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(54);
    expect(keys).toContain("GET /v2/Credentials");
    expect(keys).toContain("POST /v2/Credentials/{Sid}");
    expect(keys).toContain("DELETE /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks/{Sid}");
    expect(keys).toContain("POST /v2/Services/{Sid}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("TwilioChatClient", () => {
  test("listService pages and sends basic auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ services: [sampleService], meta: { page: 0 } }));
    const client = new TwilioChatClient({ fetch, accountSid: "AC123", authToken: "token" });
    const result = await client.listService({ PageSize: 20, PageToken: "PT1" });
    const services = result.services;
    expect(Array.isArray(services)).toBe(true);
    if (!Array.isArray(services)) throw new Error("expected services");
    expect(services[0]?.sid).toBe(serviceSid);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://chat.twilio.com");
    expect(url.pathname).toBe("/v2/Services");
    expect(url.searchParams.get("PageSize")).toBe("20");
    expect(url.searchParams.get("PageToken")).toBe("PT1");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("AC123:token")}`);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createService posts a form-encoded body with the required field", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleService, 201));
    const client = createClient({ fetch });
    const created = await client.createService({ FriendlyName: "Acme Chat" });
    expect(created.sid).toBe(serviceSid);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(new URLSearchParams(calls[0]?.body ?? "").get("FriendlyName")).toBe("Acme Chat");
  });

  test("fetchService and deleteService address the service path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(sampleService) : new Response(null, { status: 204 })
    );
    const client = new TwilioChatClient({ fetch });
    const service = await client.fetchService(serviceSid);
    expect(service.friendly_name).toBe("Acme Chat");
    await expect(client.deleteService(serviceSid)).resolves.toBeUndefined();
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      `GET /v2/Services/${serviceSid}`,
      `DELETE /v2/Services/${serviceSid}`,
    ]);
  });

  test("listBinding repeats array query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ bindings: [] }));
    const client = new TwilioChatClient({ fetch });
    await client.listBinding(serviceSid, { BindingType: ["apn", "fcm"], Identity: ["alice"] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v2/Services/${serviceSid}/Bindings`);
    expect(url.searchParams.getAll("BindingType")).toEqual(["apn", "fcm"]);
    expect(url.searchParams.getAll("Identity")).toEqual(["alice"]);
  });

  test("createChannel forwards the webhook header and form fields", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleChannel, 201));
    const client = new TwilioChatClient({ fetch });
    const channel = await client.createChannel(
      serviceSid,
      { FriendlyName: "General", Type: "public", UniqueName: "general" },
      { "X-Twilio-Webhook-Enabled": "true" }
    );
    expect(channel.unique_name).toBe("general");
    expect(calls[0]?.headers.get("X-Twilio-Webhook-Enabled")).toBe("true");
    const body = new URLSearchParams(calls[0]?.body ?? "");
    expect(body.get("FriendlyName")).toBe("General");
    expect(body.get("Type")).toBe("public");
  });

  test("createMessage and fetchMessage round-trip through the mock", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(sampleMessage, 201) : json(sampleMessage)
    );
    const client = new TwilioChatClient({ fetch });
    const sent = await client.createMessage(serviceSid, channelSid, { Body: "hello", From: "alice" });
    expect(sent.body).toBe("hello");
    const fetched = await client.fetchMessage(serviceSid, channelSid, messageSid);
    expect(fetched.sid).toBe(messageSid);
    expect(calls[0]?.method).toBe("POST");
    expect(new URLSearchParams(calls[0]?.body ?? "").get("From")).toBe("alice");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/v2/Services/${serviceSid}/Channels/${channelSid}/Messages/${messageSid}`
    );
  });

  test("createUser and updateUserChannel encode their payloads", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.includes("/Channels/")
        ? json({ channel_sid: channelSid, notification_level: "muted" })
        : json({ sid: userSid, identity: "alice" }, 201)
    );
    const client = new TwilioChatClient({ fetch });
    const user = await client.createUser(serviceSid, { Identity: "alice", FriendlyName: "Alice" });
    expect(user.identity).toBe("alice");
    const membership = await client.updateUserChannel(serviceSid, userSid, channelSid, {
      NotificationLevel: "muted",
      LastConsumedMessageIndex: 7,
    });
    expect(membership.notification_level).toBe("muted");
    const body = new URLSearchParams(calls[1]?.body ?? "");
    expect(body.get("NotificationLevel")).toBe("muted");
    expect(body.get("LastConsumedMessageIndex")).toBe("7");
  });

  test("rejects path traversal, unsupported protocols and missing parameters", () => {
    const client = new TwilioChatClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/v2/Services/{Sid}", { Sid: "../secret" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/v2/Services/{Sid}", {})).toThrow("Missing required path parameter");
    expect(() => new TwilioChatClient({ baseUrl: "ftp://example.test" }).buildUrl("/v2/Services")).toThrow(
      "Unsupported protocol"
    );
    const normalized = new TwilioChatClient({ baseUrl: "https://example.test/v2/" });
    expect(normalized.buildUrl("/v2/Services").toString()).toBe("https://example.test/v2/v2/Services");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ services: [] })
    );
    const client = new TwilioChatClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listService()).resolves.toEqual({ services: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new TwilioChatClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listService().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 and rejects malformed JSON", async () => {
    const notFound = mockFetch(() => json({ message: "missing" }, 404));
    const client = new TwilioChatClient({ fetch: notFound.fetch, maxRetries: 3 });
    await expect(client.fetchService(serviceSid)).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new TwilioChatClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(broken.listService()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const client = new TwilioChatClient({
      fetch: mockFetch(() => json({ services: [] })).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.listService()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new TwilioChatClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listService({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(54);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected_field: true }).success).toBe(false);
    }
  });

  test("tool names are unique and semantic", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(54);
    expect(names).toContain("create_message");
    expect(names).toContain("update_service");
  });

  test("fetch_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(sampleService));
    const tools = createMcpTools(new TwilioChatClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "fetch_service");
    if (!tool) {
      throw new Error("fetch_service tool missing");
    }
    const result = await tool.handler({ Sid: serviceSid });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").friendly_name).toBe("Acme Chat");
  });

  test("validates input before calling the API and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new TwilioChatClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("create_service", { FriendlyName: 42 });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("fetch_service", { Sid: serviceSid });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_channel and delete_channel handlers run end to end", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(sampleChannel, 201) : new Response(null, { status: 204 })
    );
    const server = createMcpServer(new TwilioChatClient({ fetch }));
    const created = await server.callTool("create_channel", {
      ServiceSid: serviceSid,
      FriendlyName: "General",
      Type: "private",
      "X-Twilio-Webhook-Enabled": "false",
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").sid).toBe(channelSid);
    const deleted = await server.callTool("delete_channel", {
      ServiceSid: serviceSid,
      Sid: channelSid,
    });
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["POST", "DELETE"]);
  });

  test("list_message forwards ordering and pagination", async () => {
    const { fetch, calls } = mockFetch(() => json({ messages: [sampleMessage] }));
    const server = createMcpServer(new TwilioChatClient({ fetch }));
    const result = await server.callTool("list_message", {
      ServiceSid: serviceSid,
      ChannelSid: channelSid,
      Order: "desc",
      PageSize: 10,
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("Order")).toBe("desc");
    expect(url.searchParams.get("PageSize")).toBe("10");
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    expect(MCP_SERVER.listTools()).toHaveLength(54);
    expect(MCP_SERVER.name).toBe("apisguru-apis-twilio.com-twilio_chat_v2-1.55.0-openapi");
    expect(MCP_SERVER.version).toBe("1.55.0");
    const result = await MCP_SERVER.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
  });
});
