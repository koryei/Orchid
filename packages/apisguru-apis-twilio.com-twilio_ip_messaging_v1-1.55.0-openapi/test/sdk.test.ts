import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  IpMessagingClient,
  IpMessagingError,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client";
import { MCP_TOOLS, createMcpTools, findTool } from "../src/mcp";

interface Captured {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  responder: (captured: Captured, call: number) => Response,
  captured: Captured[] = []
): typeof globalThis.fetch {
  let call = 0;
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const record: Captured = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    captured.push(record);
    call += 1;
    return responder(record, call);
  };
  return impl as typeof globalThis.fetch;
}

const jsonResponse = (payload: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });

const SPEC_ENDPOINTS: Array<{ method: string; path: string }> = [
  { method: "GET", path: "/v1/Credentials" },
  { method: "POST", path: "/v1/Credentials" },
  { method: "DELETE", path: "/v1/Credentials/{Sid}" },
  { method: "GET", path: "/v1/Credentials/{Sid}" },
  { method: "POST", path: "/v1/Credentials/{Sid}" },
  { method: "GET", path: "/v1/Services" },
  { method: "POST", path: "/v1/Services" },
  { method: "GET", path: "/v1/Services/{ServiceSid}/Channels" },
  { method: "POST", path: "/v1/Services/{ServiceSid}/Channels" },
  { method: "GET", path: "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Invites" },
  { method: "POST", path: "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Invites" },
  { method: "DELETE", path: "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Invites/{Sid}" },
  { method: "GET", path: "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Invites/{Sid}" },
  { method: "GET", path: "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Members" },
  { method: "POST", path: "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Members" },
  { method: "DELETE", path: "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}" },
  { method: "GET", path: "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}" },
  { method: "POST", path: "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}" },
  { method: "GET", path: "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Messages" },
  { method: "POST", path: "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Messages" },
  { method: "DELETE", path: "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}" },
  { method: "GET", path: "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}" },
  { method: "POST", path: "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}" },
  { method: "DELETE", path: "/v1/Services/{ServiceSid}/Channels/{Sid}" },
  { method: "GET", path: "/v1/Services/{ServiceSid}/Channels/{Sid}" },
  { method: "POST", path: "/v1/Services/{ServiceSid}/Channels/{Sid}" },
  { method: "GET", path: "/v1/Services/{ServiceSid}/Roles" },
  { method: "POST", path: "/v1/Services/{ServiceSid}/Roles" },
  { method: "DELETE", path: "/v1/Services/{ServiceSid}/Roles/{Sid}" },
  { method: "GET", path: "/v1/Services/{ServiceSid}/Roles/{Sid}" },
  { method: "POST", path: "/v1/Services/{ServiceSid}/Roles/{Sid}" },
  { method: "GET", path: "/v1/Services/{ServiceSid}/Users" },
  { method: "POST", path: "/v1/Services/{ServiceSid}/Users" },
  { method: "DELETE", path: "/v1/Services/{ServiceSid}/Users/{Sid}" },
  { method: "GET", path: "/v1/Services/{ServiceSid}/Users/{Sid}" },
  { method: "POST", path: "/v1/Services/{ServiceSid}/Users/{Sid}" },
  { method: "GET", path: "/v1/Services/{ServiceSid}/Users/{UserSid}/Channels" },
  { method: "DELETE", path: "/v1/Services/{Sid}" },
  { method: "GET", path: "/v1/Services/{Sid}" },
  { method: "POST", path: "/v1/Services/{Sid}" },
];

const SERVICE_SID = "IS00000000000000000000000000000000";
const CHANNEL_SID = "CH00000000000000000000000000000000";
const MESSAGE_SID = "IM00000000000000000000000000000000";

function firstCall(captured: Captured[]): Captured {
  const call = captured[0];
  if (!call) throw new Error("expected one captured request");
  return call;
}

describe("endpoint manifests", () => {
  test("SDK_ENDPOINTS covers 100% of the OpenAPI operations exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => ({ method: e.method, path: e.path }))).toEqual(SPEC_ENDPOINTS);
    expect(SDK_ENDPOINTS.length).toBe(40);
    expect(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).size).toBe(40);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(3);
    }
  });

  test("MCP_TOOLS covers 100% of the OpenAPI operations with schemas and handlers", () => {
    expect(MCP_TOOLS.map((t) => ({ method: t.method, path: t.path }))).toEqual(SPEC_ENDPOINTS);
    expect(MCP_TOOLS.length).toBe(40);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
    expect(new Set(MCP_TOOLS.map((t) => t.name)).size).toBe(40);
  });

  test("findTool resolves tools by name", () => {
    expect(findTool("CreateMessage")?.path).toBe("/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Messages");
    expect(findTool("ListUserChannel")?.path).toBe("/v1/Services/{ServiceSid}/Users/{UserSid}/Channels");
    expect(findTool("missing")).toBeUndefined();
  });
});

describe("IpMessagingClient", () => {
  test("listServices sends a GET to the default base URL with basic auth and pagination", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      accountSid: "AC00000000000000000000000000000000",
      authToken: "secret",
      fetch: mockFetch(() => jsonResponse({ services: [{ sid: SERVICE_SID }], meta: { page: 0 } }), captured),
    });
    const result = await client.listServices({ pageSize: 20, page: 1, pageToken: "PA123" });
    expect(result.services?.[0]?.sid).toBe(SERVICE_SID);
    const call = firstCall(captured);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/v1/Services?PageSize=20&Page=1&PageToken=PA123`);
    expect(call.headers.get("Authorization")).toBe(`Basic ${btoa("AC00000000000000000000000000000000:secret")}`);
    expect(call.headers.get("Accept")).toBe("application/json");
    expect(call.body).toBeUndefined();
  });

  test("createMessage posts a form-encoded body with path substitution", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      fetch: mockFetch(() => jsonResponse({ sid: MESSAGE_SID, body: "hello" }, 201), captured),
    });
    const message = await client.createMessage(SERVICE_SID, CHANNEL_SID, {
      body: "hello & goodbye",
      from: "alice",
      attributes: '{"k":"v"}',
    });
    expect(message.sid).toBe(MESSAGE_SID);
    const call = firstCall(captured);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(
      `${DEFAULT_BASE_URL}/v1/Services/${SERVICE_SID}/Channels/${CHANNEL_SID}/Messages`
    );
    expect(call.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    const body = new URLSearchParams(call.body ?? "");
    expect(body.get("Body")).toBe("hello & goodbye");
    expect(body.get("From")).toBe("alice");
    expect(body.get("Attributes")).toBe('{"k":"v"}');
  });

  test("listMessages forwards the array-free order filter and encodes path segments", async () => {
    const captured: Captured[] = [];
    const client = createClient({ fetch: mockFetch(() => jsonResponse({ messages: [], meta: {} }), captured) });
    await client.listMessages(SERVICE_SID, "CH with space", { order: "desc" });
    const call = firstCall(captured);
    expect(call.url).toBe(
      `${DEFAULT_BASE_URL}/v1/Services/${SERVICE_SID}/Channels/CH%20with%20space/Messages?Order=desc`
    );
  });

  test("listChannels repeats the Type query parameter for each channel type", async () => {
    const captured: Captured[] = [];
    const client = createClient({ fetch: mockFetch(() => jsonResponse({ channels: [], meta: {} }), captured) });
    await client.listChannels(SERVICE_SID, { type: ["public", "private"], pageSize: 5 });
    const url = new URL(firstCall(captured).url);
    expect(url.searchParams.getAll("Type")).toEqual(["public", "private"]);
    expect(url.searchParams.get("PageSize")).toBe("5");
  });

  test("createRole repeats the Permission form field", async () => {
    const captured: Captured[] = [];
    const client = createClient({ fetch: mockFetch(() => jsonResponse({ sid: "RL1" }, 201), captured) });
    await client.createRole(SERVICE_SID, {
      friendlyName: "admin",
      type: "channel",
      permission: ["sendMessage", "addMember"],
    });
    const body = new URLSearchParams(firstCall(captured).body ?? "");
    expect(body.getAll("Permission")).toEqual(["sendMessage", "addMember"]);
    expect(body.get("Type")).toBe("channel");
    expect(body.get("FriendlyName")).toBe("admin");
  });

  test("deleteMessage resolves with the empty 204 body", async () => {
    const captured: Captured[] = [];
    const client = createClient({ fetch: mockFetch(() => new Response(null, { status: 204 }), captured) });
    const result = await client.deleteMessage(SERVICE_SID, CHANNEL_SID, MESSAGE_SID);
    expect(result).toBeUndefined();
    expect(firstCall(captured).method).toBe("DELETE");
  });

  test("throws IpMessagingError for a non-retryable client error", async () => {
    const client = createClient({
      maxRetries: 3,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ code: 20001, message: "Bad request", status: 400 }, 400)),
    });
    const error = await client.fetchService(SERVICE_SID).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(IpMessagingError);
    const err = error as IpMessagingError;
    expect(err.status).toBe(400);
    expect((err.body as { code?: number }).code).toBe(20001);
  });

  test("retries 429 responses honouring Retry-After and then succeeds", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 2,
      baseDelayMs: 1,
      fetch: mockFetch(
        (_c, call) =>
          call < 3
            ? jsonResponse({ message: "too many requests" }, 429, { "Retry-After": "0" })
            : jsonResponse({ sid: SERVICE_SID }),
        captured
      ),
    });
    const service = await client.fetchService(SERVICE_SID);
    expect(service.sid).toBe(SERVICE_SID);
    expect(captured.length).toBe(3);
  });

  test("gives up after exhausting retries on 502", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 1,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ message: "bad gateway" }, 502), captured),
    });
    const error = await client.listUsers(SERVICE_SID).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(IpMessagingError);
    expect((error as IpMessagingError).status).toBe(502);
    expect(captured.length).toBe(2);
  });

  test("aborts requests that exceed the timeout", async () => {
    const slowFetch = ((_input: string | URL | Request, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = createClient({ timeoutMs: 5, maxRetries: 0, fetch: slowFetch });
    const error = await client.fetchUser(SERVICE_SID, "US1").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe("aborted");
  });

  test("rejects malformed JSON success payloads", async () => {
    const client = createClient({ fetch: mockFetch(() => new Response("{not-json", { status: 200 })) });
    const error = await client.fetchChannel(SERVICE_SID, CHANNEL_SID).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(IpMessagingError);
    expect((error as IpMessagingError).status).toBe(200);
  });

  test("blocks CRLF header injection", async () => {
    const client = createClient({
      headers: { "X-Trace": "value\r\nX-Injected: 1" },
      fetch: mockFetch(() => jsonResponse({})),
    });
    const error = await client.listRoles(SERVICE_SID).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(IpMessagingError);
    expect((error as Error).message).toContain("CRLF");
  });

  test("rejects non-http base URLs", async () => {
    const client = createClient({ baseUrl: "file:///etc/passwd", fetch: mockFetch(() => jsonResponse({})) });
    const error = await client.listCredentials().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(IpMessagingError);
    expect((error as Error).message).toContain("Unsupported protocol");
  });

  test("throws on missing path parameters without issuing a request", async () => {
    const captured: Captured[] = [];
    const client = new IpMessagingClient({ fetch: mockFetch(() => jsonResponse({}), captured) });
    const error = await client.fetchRole(SERVICE_SID, "").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(IpMessagingError);
    expect((error as Error).message).toContain("Missing required path parameter");
    expect(captured.length).toBe(0);
  });
});

describe("MCP tools", () => {
  test("CreateMessage handler validates input and forwards to the SDK", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({
      fetch: mockFetch(() => jsonResponse({ sid: MESSAGE_SID, body: "hi", was_edited: false }, 201), captured),
    });
    const tool = tools.find((t) => t.name === "CreateMessage");
    if (!tool) throw new Error("tool missing");
    const result = (await tool.handler({
      serviceSid: SERVICE_SID,
      channelSid: CHANNEL_SID,
      body: "hi",
      from: "bob",
    })) as { sid: string; body: string };
    expect(result.sid).toBe(MESSAGE_SID);
    expect(captured.length).toBe(1);
    const body = new URLSearchParams(firstCall(captured).body ?? "");
    expect(body.get("Body")).toBe("hi");
    expect(body.get("From")).toBe("bob");
  });

  test("UpdateService handler maps camelCase options to Twilio form fields", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse({ sid: SERVICE_SID }), captured) });
    const tool = tools.find((t) => t.name === "UpdateService");
    if (!tool) throw new Error("tool missing");
    await tool.handler({
      sid: SERVICE_SID,
      friendlyName: "renamed",
      readStatusEnabled: true,
      limitsChannelMembers: 10,
      webhookFilters: ["onMessageSent"],
      webhookMethod: "POST",
    });
    const body = new URLSearchParams(firstCall(captured).body ?? "");
    expect(body.get("FriendlyName")).toBe("renamed");
    expect(body.get("ReadStatusEnabled")).toBe("true");
    expect(body.get("Limits.ChannelMembers")).toBe("10");
    expect(body.get("WebhookFilters")).toBe("onMessageSent");
    expect(body.get("WebhookMethod")).toBe("POST");
  });

  test("ListUserChannel handler passes identifiers and paging", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse({ channels: [], meta: {} }), captured) });
    const tool = tools.find((t) => t.name === "ListUserChannel");
    if (!tool) throw new Error("tool missing");
    await tool.handler({ serviceSid: SERVICE_SID, userSid: "US00000000000000000000000000000000", pageSize: 3 });
    expect(firstCall(captured).url).toBe(
      `${DEFAULT_BASE_URL}/v1/Services/${SERVICE_SID}/Users/US00000000000000000000000000000000/Channels?PageSize=3`
    );
  });

  test("handlers reject missing required fields and unknown keys", async () => {
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse({})) });
    const createInvite = tools.find((t) => t.name === "CreateInvite");
    if (!createInvite) throw new Error("tool missing");
    await expect(createInvite.handler({ serviceSid: SERVICE_SID, channelSid: CHANNEL_SID })).rejects.toThrow();
    await expect(
      createInvite.handler({ serviceSid: SERVICE_SID, channelSid: CHANNEL_SID, identity: "alice", extra: 1 })
    ).rejects.toThrow();

    const listMessages = tools.find((t) => t.name === "ListMessage");
    if (!listMessages) throw new Error("tool missing");
    await expect(
      listMessages.handler({ serviceSid: SERVICE_SID, channelSid: CHANNEL_SID, order: "sideways" })
    ).rejects.toThrow();
    expect(
      listMessages.inputSchema.safeParse({ serviceSid: SERVICE_SID, channelSid: CHANNEL_SID, order: "asc" }).success
    ).toBe(true);
  });
});
