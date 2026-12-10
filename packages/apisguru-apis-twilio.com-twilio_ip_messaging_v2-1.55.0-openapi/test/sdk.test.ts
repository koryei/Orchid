import { describe, expect, it } from "bun:test";
import {
  ApiError,
  IpMessagingClient,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  callTool,
  createClient,
  createMcpServer,
  webhookEnabledHeader,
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

const serviceSid = "IS00000000000000000000000000000001";
const channelSid = "CH00000000000000000000000000000001";

const servicePayload = {
  sid: serviceSid,
  friendly_name: "chat",
  date_created: "2024-01-01T00:00:00Z",
};

describe("SDK_ENDPOINTS parity", () => {
  it("declares every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(54);
    expect(new Set(keys).size).toBe(54);
    expect(keys).toContain("GET /v2/Credentials");
    expect(keys).toContain("POST /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages");
    expect(keys).toContain("DELETE /v2/Services/{ServiceSid}/Users/{UserSid}/Channels/{ChannelSid}");
    expect(keys).toContain("POST /v2/Services/{Sid}");
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("IpMessagingClient", () => {
  it("sends basic auth and paginates /v2/Services", async () => {
    const { fetch, calls } = mockFetch(() =>
      jsonResponse({ services: [servicePayload], meta: { page: 0, page_size: 50 } }),
    );
    const client = createClient({
      baseUrl: "https://ip-messaging.example.test",
      accountSid: "AC00000000000000000000000000000001",
      authToken: "secret-token",
      fetch,
    });

    const page = await client.listServices({ PageSize: 20, Page: 1, PageToken: "tok" });

    expect(page.services?.[0]?.sid).toBe(serviceSid);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url).toBe(
      "https://ip-messaging.example.test/v2/Services?PageSize=20&Page=1&PageToken=tok",
    );
    expect(call?.headers.get("Authorization")).toBe(
      `Basic ${btoa("AC00000000000000000000000000000001:secret-token")}`,
    );
  });

  it("posts a url-encoded form body to create a channel", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ sid: channelSid, type: "public" }, { status: 201 }));
    const client = createClient({ baseUrl: "https://ip-messaging.example.test", fetch });

    const channel = await client.createChannel(
      serviceSid,
      { FriendlyName: "general", Type: "public" },
      { headers: webhookEnabledHeader("true") },
    );

    expect(channel.sid).toBe(channelSid);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(`https://ip-messaging.example.test/v2/Services/${serviceSid}/Channels`);
    expect(call?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(call?.headers.get("X-Twilio-Webhook-Enabled")).toBe("true");
    const body = new URLSearchParams(call?.body ?? "");
    expect(body.get("FriendlyName")).toBe("general");
    expect(body.get("Type")).toBe("public");
  });

  it("encodes repeated array query values and path params", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ bindings: [], meta: {} }));
    const client = createClient({ baseUrl: "https://ip-messaging.example.test", fetch });

    await client.listBindings(serviceSid, { BindingType: ["gcm", "apn"], Identity: ["alice"] });

    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v2/Services/${serviceSid}/Bindings`);
    expect(url.searchParams.getAll("BindingType")).toEqual(["gcm", "apn"]);
    expect(url.searchParams.getAll("Identity")).toEqual(["alice"]);
  });

  it("returns void for 204 delete responses", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ baseUrl: "https://ip-messaging.example.test", fetch });

    const result = await client.deleteService(serviceSid);

    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(`https://ip-messaging.example.test/v2/Services/${serviceSid}`);
  });

  it("retries 503 then succeeds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1
        ? new Response(JSON.stringify({ message: "unavailable" }), { status: 503 })
        : jsonResponse(servicePayload),
    );
    const client = createClient({ baseUrl: "https://ip-messaging.example.test", fetch, baseDelayMs: 1 });

    const service = await client.fetchService(serviceSid);

    expect(service.sid).toBe(serviceSid);
    expect(calls).toHaveLength(2);
  });

  it("honours Retry-After on 429 and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1
        ? new Response("{}", { status: 429, headers: { "Retry-After": "0" } })
        : jsonResponse({ sid: channelSid }),
    );
    const client = createClient({ baseUrl: "https://ip-messaging.example.test", fetch, baseDelayMs: 1 });

    const channel = await client.fetchChannel(serviceSid, channelSid);

    expect(channel.sid).toBe(channelSid);
    expect(calls).toHaveLength(2);
  });

  it("surfaces the Twilio error message for non-retryable failures", async () => {
    const { fetch, calls } = mockFetch(() =>
      new Response(JSON.stringify({ code: 20404, message: "The requested resource was not found", status: 404 }), {
        status: 404,
      }),
    );
    const client = createClient({ baseUrl: "https://ip-messaging.example.test", fetch, baseDelayMs: 1 });

    const error = await client.fetchUser(serviceSid, "US1").catch((err: unknown) => err);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect((error as ApiError).message).toBe("The requested resource was not found");
    expect(calls).toHaveLength(1);
  });

  it("aborts a request that exceeds the timeout", async () => {
    const client = new IpMessagingClient({
      baseUrl: "https://ip-messaging.example.test",
      fetch: hangingFetch,
      timeoutMs: 5,
      maxRetries: 0,
    });

    const error = await client.listCredentials().catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).name).toBe("AbortError");
  });

  it("rejects unsafe base URLs (SSRF guard)", async () => {
    const client = createClient({ baseUrl: "ftp://ip-messaging.example.test" });

    const error = await client.listServices().catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("Unsupported protocol");
  });

  it("rejects path traversal in path parameters", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: "https://ip-messaging.example.test", fetch });

    const error = await client.fetchService("../admin").catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });

  it("rejects CRLF injection in header values", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: "https://ip-messaging.example.test", fetch });

    const error = await client
      .listServices({}, { headers: { "X-Twilio-Webhook-Enabled": "true\r\nX-Evil: 1" } })
      .catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("CRLF");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP_TOOLS", () => {
  it("covers every endpoint with a strict schema and handler", () => {
    const mcpKeys = MCP_TOOLS.map((t) => `${t.method} ${t.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
    expect(new Set(MCP_TOOLS.map((t) => t.name)).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(typeof tool.handler).toBe("function");
    }
  });

  it("invokes the SDK through a tool handler", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ messages: [{ sid: "IM1", body: "hi" }], meta: {} }));
    const client = createClient({ baseUrl: "https://ip-messaging.example.test", fetch });
    const server = createMcpServer(client);

    const result = await server.callTool("list_message", {
      ServiceSid: serviceSid,
      ChannelSid: channelSid,
      Order: "desc",
      PageSize: 10,
    });

    expect(result).toEqual({ messages: [{ sid: "IM1", body: "hi" }], meta: {} });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v2/Services/${serviceSid}/Channels/${channelSid}/Messages`);
    expect(url.searchParams.get("Order")).toBe("desc");
    expect(url.searchParams.get("PageSize")).toBe("10");
  });

  it("forwards the webhook header through create_message", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ sid: "IM2", body: "hello" }, { status: 201 }));
    const client = createClient({ baseUrl: "https://ip-messaging.example.test", fetch });

    await callTool(client, "create_message", {
      ServiceSid: serviceSid,
      ChannelSid: channelSid,
      Body: "hello",
      "X-Twilio-Webhook-Enabled": "false",
    });

    expect(calls[0]?.headers.get("X-Twilio-Webhook-Enabled")).toBe("false");
    expect(new URLSearchParams(calls[0]?.body ?? "").get("Body")).toBe("hello");
  });

  it("rejects invalid arguments before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: "https://ip-messaging.example.test", fetch });

    const error = await callTool(client, "list_channel_webhook", {
      ServiceSid: serviceSid,
      ChannelSid: channelSid,
      PageSize: 5000,
    }).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect(calls).toHaveLength(0);
  });

  it("rejects unknown tool names", async () => {
    const client = createClient({ baseUrl: "https://ip-messaging.example.test" });
    const error = await callTool(client, "nope", {}).catch((err: unknown) => err);
    expect((error as Error).message).toBe("Unknown MCP tool: nope");
  });
});
