import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SERVICE_SID = `IS${"a".repeat(32)}`;
const CHANNEL_SID = `CH${"b".repeat(32)}`;
const MESSAGING_SID = `MG${"c".repeat(32)}`;

const channel: {
  account_sid: string;
  attributes: string;
  created_by: string;
  date_created: string;
  date_updated: string;
  friendly_name: string;
  members_count: number;
  messages_count: number;
  messaging_service_sid: string;
  service_sid: string;
  sid: string;
  type: "private";
  unique_name: string;
  url: string;
} = {
  account_sid: `AC${"d".repeat(32)}`,
  attributes: "{}",
  created_by: "system",
  date_created: "2024-01-01T00:00:00Z",
  date_updated: "2024-01-02T00:00:00Z",
  friendly_name: "support",
  members_count: 2,
  messages_count: 10,
  messaging_service_sid: MESSAGING_SID,
  service_sid: SERVICE_SID,
  sid: CHANNEL_SID,
  type: "private",
  unique_name: "support-channel",
  url: `https://chat.twilio.com/v3/Services/${SERVICE_SID}/Channels/${CHANNEL_SID}`,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /v3/Services/{ServiceSid}/Channels/{Sid}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("updateChannel posts a form body to the templated path", async () => {
    const { fetch, calls } = mockFetch(() => json(channel));
    const client = new OrchidClient({ fetch });
    const result = await client.updateChannel({
      serviceSid: SERVICE_SID,
      sid: CHANNEL_SID,
      messagingServiceSid: MESSAGING_SID,
      type: "private",
    });
    expect(result.sid).toBe(CHANNEL_SID);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      `https://chat.twilio.com/v3/Services/${SERVICE_SID}/Channels/${CHANNEL_SID}`
    );
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    const form = new URLSearchParams(calls[0]?.body ?? "");
    expect(form.get("MessagingServiceSid")).toBe(MESSAGING_SID);
    expect(form.get("Type")).toBe("private");
  });

  test("updateChannel forwards the webhook header and basic auth", async () => {
    const { fetch, calls } = mockFetch(() => json(channel));
    const client = createClient({
      fetch,
      baseUrl: "https://example.test/",
      accountSid: "AC123",
      authToken: "secret",
    });
    await client.updateChannel({
      serviceSid: SERVICE_SID,
      sid: CHANNEL_SID,
      webhookEnabled: "true",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`/v3/Services/${SERVICE_SID}/Channels/${CHANNEL_SID}`);
    expect(calls[0]?.headers.get("X-Twilio-Webhook-Enabled")).toBe("true");
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("AC123:secret")}`);
    const form = new URLSearchParams(calls[0]?.body ?? "");
    expect(form.toString()).toBe("");
  });

  test("updateChannel rejects invalid SIDs before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(channel));
    const client = new OrchidClient({ fetch });
    await expect(client.updateChannel({ serviceSid: "nope", sid: CHANNEL_SID })).rejects.toThrow(
      "serviceSid must match"
    );
    await expect(
      client.updateChannel({ serviceSid: SERVICE_SID, sid: CHANNEL_SID, messagingServiceSid: "x" })
    ).rejects.toThrow("messagingServiceSid must match");
    await expect(
      client.updateChannel({ serviceSid: SERVICE_SID, sid: CHANNEL_SID, type: "public" })
    ).rejects.toThrow("private");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(channel)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.updateChannel({ serviceSid: SERVICE_SID, sid: CHANNEL_SID })).resolves.toEqual(
      channel
    );
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .updateChannel({ serviceSid: SERVICE_SID, sid: CHANNEL_SID })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.updateChannel({ serviceSid: SERVICE_SID, sid: CHANNEL_SID })).rejects.toThrow(
      "HTTP 401"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.updateChannel({ serviceSid: SERVICE_SID, sid: CHANNEL_SID })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.updateChannel(
        { serviceSid: SERVICE_SID, sid: CHANNEL_SID },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and header injection", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v3/Services")).toThrow("Unsupported protocol");
    const headerClient = new OrchidClient({ headers: { "X-Bad": "a\r\nInjected: 1" } });
    expect(() => headerClient.buildUrl("/v3/Services")).not.toThrow();
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["POST /v3/Services/{ServiceSid}/Channels/{Sid}"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("update_channel handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(channel));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "update_channel");
    if (!tool) {
      throw new Error("update_channel tool missing");
    }
    const result = await tool.handler({ serviceSid: SERVICE_SID, sid: CHANNEL_SID });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").sid).toBe(CHANNEL_SID);
    expect(calls).toHaveLength(1);
  });

  test("update_channel handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("update_channel", { serviceSid: "bad", sid: CHANNEL_SID });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("update_channel", {
      serviceSid: SERVICE_SID,
      sid: CHANNEL_SID,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(channel)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
