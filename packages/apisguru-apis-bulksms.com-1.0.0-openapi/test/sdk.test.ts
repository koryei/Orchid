import { describe, expect, test } from "bun:test";
import {
  BulkSmsClient,
  BulkSmsError,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import { MCP_TOOLS, createTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  authorization: string | null;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status = 200): Response {
  return new Response(null, { status });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      authorization: headers.get("Authorization"),
    });
    return queue.shift() ?? jsonResponse({ title: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const MESSAGE = {
  id: "1-00000000000522347562",
  type: "SENT",
  to: "+27001234567",
  body: "Hello World!",
  from: "1111111",
  status: { id: "SENT.null", type: "SENT" },
  encoding: "TEXT",
  numberOfParts: 1,
  submission: { id: "1-00000000000522347562", date: "2019-02-18T13:00:00+02:00" },
};

const SPEC_ENDPOINT_KEYS = [
  "GET /blocked-numbers",
  "POST /blocked-numbers",
  "POST /credit/transfer",
  "GET /messages",
  "POST /messages",
  "GET /messages/send",
  "GET /messages/{id}",
  "GET /messages/{id}/relatedReceivedMessages",
  "GET /profile",
  "POST /rmm/pre-sign-attachment",
  "GET /webhooks",
  "POST /webhooks",
  "GET /webhooks/{id}",
  "POST /webhooks/{id}",
  "DELETE /webhooks/{id}",
].sort();

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every operation of the BulkSMS spec", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual(SPEC_ENDPOINT_KEYS);
    for (const entry of SDK_ENDPOINTS) {
      expect(typeof entry.operationId).toBe("string");
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS mirrors SDK_ENDPOINTS with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const toolKeys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(toolKeys).toEqual(SPEC_ENDPOINT_KEYS);
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.handler).toBe("function");
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(entry.description.length).toBeGreaterThan(0);
    }
    expect(findTool("send_messages")?.path).toBe("/messages");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("BulkSmsClient", () => {
  test("sends Basic auth and lists messages with filters", async () => {
    const mock = makeFetch([jsonResponse([MESSAGE])]);
    const client = createClient({ fetch: mock.fetch, username: "Aladdin", password: "OpenSesame" });
    const result = await client.listMessages({ filter: "type=SENT", limit: 50, sortOrder: "ASCENDING" });

    expect(result[0]?.id).toBe(MESSAGE.id);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.authorization).toBe("Basic QWxhZGRpbjpPcGVuU2VzYW1l");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.bulksms.com");
    expect(url.pathname).toBe("/v1/messages");
    expect(url.searchParams.get("filter")).toBe("type=SENT");
    expect(url.searchParams.get("limit")).toBe("50");
    expect(url.searchParams.get("sortOrder")).toBe("ASCENDING");
  });

  test("posts a batch of submissions as JSON", async () => {
    const mock = makeFetch([jsonResponse([MESSAGE], 201)]);
    const client = new BulkSmsClient({ fetch: mock.fetch, auth: "Basic abc" });
    const created = await client.sendMessages([{ to: "+27001234567", body: "Hello World!" }], {
      autoUnicode: true,
      deduplicationId: 42,
    });

    expect(created.length).toBe(1);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.authorization).toBe("Basic abc");
    const url = new URL(call?.url ?? "");
    expect(url.searchParams.get("auto-unicode")).toBe("true");
    expect(url.searchParams.get("deduplication-id")).toBe("42");
    expect(JSON.parse(call?.body ?? "null")).toEqual([{ to: "+27001234567", body: "Hello World!" }]);
  });

  test("sends a simple message over GET with encoded parameters", async () => {
    const mock = makeFetch([jsonResponse([MESSAGE], 201)]);
    const client = createClient({ fetch: mock.fetch });
    await client.sendSimpleMessage({ to: "+270000000", body: "Hello World" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/messages/send");
    expect(url.searchParams.get("to")).toBe("+270000000");
    expect(url.searchParams.get("body")).toBe("Hello World");

    await expect(client.sendSimpleMessage({ to: "", body: "x" })).rejects.toThrow("to is required");
    await expect(client.sendSimpleMessage({ to: "+1", body: "" })).rejects.toThrow("body is required");
  });

  test("encodes path parameters when fetching a message", async () => {
    const mock = makeFetch([jsonResponse(MESSAGE)]);
    const client = createClient({ fetch: mock.fetch });
    const message = await client.getMessage("a/b c");

    expect(message.type).toBe("SENT");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/messages/a%2Fb%20c");
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ title: "Too Many Requests" }, 429, { "Retry-After": "0" }),
      jsonResponse(MESSAGE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const message = await client.getMessage("42");

    expect(message.id).toBe(MESSAGE.id);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses up to maxRetries", async () => {
    const mock = makeFetch([
      jsonResponse({ title: "Unavailable" }, 503),
      jsonResponse({ title: "Unavailable" }, 503),
      jsonResponse(MESSAGE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const message = await client.getMessage("42");

    expect(message.id).toBe(MESSAGE.id);
    expect(mock.calls.length).toBe(3);
  });

  test("throws BulkSmsError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ title: "Not Found", status: 404 }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getMessage("missing")).rejects.toBeInstanceOf(BulkSmsError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws BulkSmsError when a successful response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getProfile()).rejects.toBeInstanceOf(BulkSmsError);
  });

  test("handles empty response bodies for void operations", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.deleteWebhook("7");

    expect(result).toBeUndefined();
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("rejects CRLF injection in configured header values", async () => {
    const mock = makeFetch([jsonResponse(MESSAGE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nB" } });

    await expect(client.getProfile()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects non http(s) base urls", async () => {
    const mock = makeFetch([jsonResponse(MESSAGE)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getProfile()).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("covers the remaining endpoints against a stateful mock", async () => {
    const mock = makeFetch([
      jsonResponse([{ id: 234, phoneNumber: "44123456789" }]),
      emptyResponse(200),
      emptyResponse(200),
      jsonResponse([MESSAGE]),
      jsonResponse({ putUrl: "https://some.place/a.pdf", fetchUrl: "https://smsattach.it/a.pdf", fields: [] }),
      jsonResponse([{ id: 1, name: "hook", url: "https://example.com", triggerScope: "SENT" }]),
      jsonResponse({ id: 1, name: "hook", url: "https://example.com", triggerScope: "SENT" }),
      jsonResponse({ id: 1, name: "hook2", url: "https://example.com", triggerScope: "RECEIVED" }),
      emptyResponse(200),
      jsonResponse({ id: "u1", username: "roboto", created: "2019-01-01T00:00:00Z", credits: {}, quota: {} }),
    ]);
    const client = createClient({ fetch: mock.fetch });

    expect((await client.listBlockedNumbers({ minId: 1, limit: 10 })).length).toBe(1);
    await client.createBlockedNumber(["44123456789"]);
    await client.transferCredits({ toUsername: "bobby", toUserId: 2, credits: 10 });
    expect((await client.listRelatedReceivedMessages("1")).length).toBe(1);
    await client.preSignAttachment({ fileExtension: "pdf", mediaType: "application/pdf" });
    expect((await client.listWebhooks()).length).toBe(1);
    expect((await client.getWebhook("1")).id).toBe(1);
    const updated = await client.updateWebhook("1", {
      name: "hook2",
      url: "https://example.com",
      triggerScope: "RECEIVED",
    });
    expect(updated.name).toBe("hook2");
    await client.deleteWebhook("1");
    expect((await client.getProfile()).username).toBe("roboto");

    const paths = mock.calls.map((call) => `${call.method} ${new URL(call.url).pathname}`);
    expect(paths).toEqual([
      "GET /v1/blocked-numbers",
      "POST /v1/blocked-numbers",
      "POST /v1/credit/transfer",
      "GET /v1/messages/1/relatedReceivedMessages",
      "POST /v1/rmm/pre-sign-attachment",
      "GET /v1/webhooks",
      "GET /v1/webhooks/1",
      "POST /v1/webhooks/1",
      "DELETE /v1/webhooks/1",
      "GET /v1/profile",
    ]);
  });
});

describe("MCP tool handlers", () => {
  test("send_messages validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse([MESSAGE], 201)]);
    const tools = createTools({ fetch: mock.fetch });
    const tool = tools.find((entry) => entry.name === "send_messages");
    expect(tool).toBeDefined();
    if (!tool) return;

    const parsed = tool.inputSchema.safeParse({ entries: [{ to: "+27001234567", body: "Hi" }] });
    expect(parsed.success).toBe(true);
    const result = await tool.handler(parsed.success ? parsed.data : {});
    expect(Array.isArray(result)).toBe(true);
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.method).toBe("POST");
  });

  test("get_message rejects an empty id at the schema level", () => {
    const tool = findTool("get_message");
    expect(tool?.inputSchema.safeParse({ id: "" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ id: "1" }).success).toBe(true);
  });

  test("create_webhook rejects unknown properties and invalid urls", () => {
    const tool = findTool("create_webhook");
    expect(tool?.inputSchema.safeParse({ name: "h", url: "not-a-url", triggerScope: "SENT" }).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ name: "h", url: "https://example.com", triggerScope: "SENT", extra: 1 }).success
    ).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ name: "h", url: "https://example.com", triggerScope: "SENT" }).success
    ).toBe(true);
  });

  test("handler dispatches the webhook update endpoint", async () => {
    const mock = makeFetch([jsonResponse({ id: 9, name: "updated" })]);
    const tools = createTools({ fetch: mock.fetch });
    const tool = tools.find((entry) => entry.name === "update_webhook");
    if (!tool) throw new Error("update_webhook tool missing");

    const parsed = tool.inputSchema.parse({
      id: "9",
      entry: { name: "updated", url: "https://example.com", triggerScope: "SENT" },
    });
    const result = await tool.handler(parsed);
    expect((result as { name?: string }).name).toBe("updated");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/webhooks/9");
    expect(mock.calls[0]?.method).toBe("POST");
  });

  test("handler surfaces API errors", async () => {
    const mock = makeFetch([jsonResponse({ title: "Insufficient Credits", status: 403 }, 403)]);
    const tools = createTools({ fetch: mock.fetch });
    const tool = tools.find((entry) => entry.name === "send_simple_message");
    if (!tool) throw new Error("send_simple_message tool missing");

    const parsed = tool.inputSchema.parse({ to: "+270000000", body: "Hi" });
    await expect(tool.handler(parsed)).rejects.toBeInstanceOf(BulkSmsError);
  });
});
