import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SakariClient,
  createClient,
} from "../src/client.js";
import { MCP_TOOLS, createSdkTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  headers: Headers;
}

const SAMPLE_CONTACT = {
  id: "ct-1",
  firstName: "Chris",
  lastName: "Thomson",
  email: "chris@sakari.io",
  mobile: { number: "+1234567890", country: "US" },
  valid: true,
};

const SAMPLE_MESSAGE = {
  id: "msg-1",
  message: "Hello from Sakari",
  outgoing: true,
  status: "sent",
  segments: 1,
  phoneNumber: "+1234567890",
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
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      headers: new Headers(init?.headers),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 26 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(26);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("POST /oauth2/token")).toBe(true);
    expect(keys.has("GET /v1/accounts/{accountId}/campaigns")).toBe(true);
    expect(keys.has("DELETE /v1/accounts/{accountId}/webhooks/{url}")).toBe(true);
    expect(keys.has("POST /v1/tools/sharefile")).toBe(true);
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS mirrors the SDK manifest with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(26);
    for (const entry of SDK_ENDPOINTS) {
      const found = MCP_TOOLS.find(
        (mcpTool) => mcpTool.method === entry.method && mcpTool.path === entry.path
      );
      expect(found).toBeDefined();
      expect(typeof found?.handler).toBe("function");
      expect(typeof found?.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("messages_send")?.path).toBe("/v1/accounts/{accountId}/messages");
  });
});

describe("SakariClient", () => {
  test("builds campaign list query parameters and sends the bearer token", async () => {
    const mock = makeFetch([
      jsonResponse({
        success: true,
        pagination: { offset: 0, limit: 10, totalCount: 1 },
        data: [{ id: "cmp-1", name: "Marketing Campaign" }],
      }),
    ]);
    const client = createClient({ fetch: mock.fetch, accessToken: "jwt-token" });
    const result = await client.campaignsFetchAll("acct-1", { offset: 5, limit: 10, name: "Mark" });

    expect(result.pagination?.totalCount).toBe(1);
    expect(result.data?.[0]?.name).toBe("Marketing Campaign");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.sakari.io");
    expect(url.pathname).toBe("/v1/accounts/acct-1/campaigns");
    expect(url.searchParams.get("offset")).toBe("5");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("name")).toBe("Mark");
    expect(call?.headers.get("Authorization")).toBe("Bearer jwt-token");
  });

  test("creates a contact with a JSON body and merge strategy", async () => {
    const mock = makeFetch([jsonResponse({ success: true, data: [SAMPLE_CONTACT] }, 201)]);
    const client = createClient({ fetch: mock.fetch, accessToken: "t" });
    const result = await client.contactsCreate(
      "acct-1",
      { firstName: "Chris", mobile: { number: "+1234567890", country: "US" } },
      { mergeStrategy: "core" }
    );

    const data = result.data;
    expect(Array.isArray(data)).toBe(true);
    if (!Array.isArray(data)) throw new Error("expected a contacts list payload");
    expect(data[0]?.firstName).toBe("Chris");

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(new URL(call?.url ?? "").searchParams.get("mergeStrategy")).toBe("core");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      firstName: "Chris",
      mobile: { number: "+1234567890", country: "US" },
    });
  });

  test("fetches a message by id and encodes the path segments", async () => {
    const mock = makeFetch([jsonResponse({ success: true, data: SAMPLE_MESSAGE })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.messagesFetch("acct 1", "msg/1");

    expect(result.data?.id).toBe("msg-1");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/accounts/acct%201/messages/msg%2F1");
  });

  test("stores the access token returned by the OAuth endpoint", async () => {
    const mock = makeFetch([
      jsonResponse({ access_token: "fresh-jwt", token_type: "Bearer" }),
      jsonResponse({ success: true, data: [] }),
    ]);
    const client = new SakariClient({ fetch: mock.fetch });
    const token = await client.authToken({
      grant_type: "client_credentials",
      client_id: "id",
      client_secret: "secret",
    });

    expect(token.access_token).toBe("fresh-jwt");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({
      grant_type: "client_credentials",
      client_id: "id",
      client_secret: "secret",
    });

    await client.webhooksFetchAll("acct-1");
    expect(mock.calls[1]?.headers.get("Authorization")).toBe("Bearer fresh-jwt");
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ success: true, data: [{ id: "tpl-1" }] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.templatesFetchAll("acct-1");

    expect(result.data?.[0]?.id).toBe("tpl-1");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response twice before succeeding", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 502),
      jsonResponse({ data: { requested: 1, valid: 1, jobId: "job-9" } }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.messagesSend("acct-1", { template: "hi", type: "SMS" });

    expect(result.data?.jobId).toBe("job-9");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ success: false, error: { code: "CONT-001" } }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.contactsFetch("acct-1", "missing")).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a successful response contains malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.conversationsFetchAll("acct-1")).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing path parameter before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({ success: true })]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.templatesFetch("", "tpl-1")).rejects.toThrow("Missing path parameter");
    expect(mock.calls.length).toBe(0);
  });

  test("blocks header injection through CRLF in configured headers", async () => {
    const mock = makeFetch([jsonResponse({ success: true })]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nb" } });

    await expect(client.webhooksFetchAll("acct-1")).rejects.toThrow("CRLF");
    expect(mock.calls.length).toBe(0);
  });

  test("handles the 204 no-content unsubscribe response", async () => {
    const mock = makeFetch([new Response(null, { status: 204 })]);
    const client = createClient({ fetch: mock.fetch });
    await client.webhooksUnsubscribe("acct-1", "https%3A%2F%2Fmyserver.com%2Fhook");

    const call = mock.calls[0];
    expect(call?.method).toBe("DELETE");
    expect(new URL(call?.url ?? "").pathname).toBe(
      "/v1/accounts/acct-1/webhooks/https%253A%252F%252Fmyserver.com%252Fhook"
    );
  });

  test("uploads a file as multipart form data to the sharefile tool", async () => {
    const mock = makeFetch([
      jsonResponse({ success: true, data: { link: "https://files.sakari.io/x", expires: "2025-01-01T00:00:00Z" } }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.toolsShareFile(new TextEncoder().encode("hello"), "note.txt", "text/plain");

    expect(result.data?.link).toBe("https://files.sakari.io/x");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("Content-Type")).toContain("multipart/form-data");
  });
});

describe("MCP tool handlers", () => {
  test("messages_send handler validates input and posts the message payload", async () => {
    const mock = makeFetch([jsonResponse({ data: { requested: 1, valid: 1, jobId: "job-1" } })]);
    const entry = createSdkTools({ fetch: mock.fetch }).find((candidate) => candidate.name === "messages_send");
    expect(entry).toBeDefined();
    const parsed = entry?.inputSchema.safeParse({
      accountId: "acct-1",
      message: { template: "Congratulations!", type: "SMS" },
    });
    expect(parsed?.success).toBe(true);
    if (!entry || !parsed || !parsed.success) return;

    const result = (await entry.handler(parsed.data)) as { data?: { jobId?: string } };
    expect(result.data?.jobId).toBe("job-1");
    expect(mock.calls[0]?.method).toBe("POST");
    expect(mock.calls[0]?.url).toBe("https://api.sakari.io/v1/accounts/acct-1/messages");
  });

  test("webhooks_subscribe handler forwards the callback url", async () => {
    const mock = makeFetch([jsonResponse({ success: true, data: { url: "https://myserver.com/hook" } })]);
    const entry = createSdkTools({ fetch: mock.fetch }).find((candidate) => candidate.name === "webhooks_subscribe");
    const parsed = entry?.inputSchema.safeParse({
      accountId: "acct-1",
      webhook: { url: "https://myserver.com/hook", eventTypes: ["message-received"] },
    });
    expect(parsed?.success).toBe(true);
    if (!entry || !parsed || !parsed.success) return;

    const result = (await entry.handler(parsed.data)) as { data?: { url?: string } };
    expect(result.data?.url).toBe("https://myserver.com/hook");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({
      url: "https://myserver.com/hook",
      eventTypes: ["message-received"],
    });
  });

  test("schemas reject unknown properties and empty account ids", () => {
    const entry = MCP_TOOLS.find((candidate) => candidate.name === "contacts_fetch_all");
    expect(entry?.inputSchema.safeParse({ accountId: "" }).success).toBe(false);
    expect(entry?.inputSchema.safeParse({ accountId: "a", unexpected: true }).success).toBe(false);
    expect(entry?.inputSchema.safeParse({ accountId: "a", limit: 500 }).success).toBe(false);
  });
});
