import { describe, expect, test } from "bun:test";
import { ApiError, MailscriptClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import { MCP_TOOLS, createTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  authorization: string | null;
}

const SAMPLE_KEY = {
  id: "key_1",
  name: "primary",
  read: true,
  write: false,
  createdBy: "user_1",
  createdAt: "2024-05-01T10:00:00Z",
};

const SAMPLE_USER = {
  id: "user_1",
  displayName: "Ada Lovelace",
  email: "ada@example.com",
  createdAt: "2024-01-01T00:00:00Z",
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      authorization: headers.get("Authorization"),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS lists every Mailscript operation without duplicates", () => {
    expect(SDK_ENDPOINTS.length).toBe(38);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(38);
    expect(keys.has("GET /actions")).toBe(true);
    expect(keys.has("POST /verifications/{verification}/verify")).toBe(true);
    expect(keys.has("DELETE /addresses/{address}/keys/{key}")).toBe(true);
  });

  test("MCP_TOOLS mirrors the SDK endpoint manifest exactly", () => {
    expect(MCP_TOOLS.length).toBe(38);
    const sdk = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdk.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("send_email")?.path).toBe("/send");
  });
});

describe("MailscriptClient", () => {
  test("sends a bearer token and hits the versioned base path", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_USER)]);
    const client = createClient({ fetch: mock.fetch, token: "jwt-token" });
    const user = await client.getAuthenticatedUser();

    expect(user.email).toBe("ada@example.com");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.authorization).toBe("Bearer jwt-token");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.mailscript.com");
    expect(url.pathname).toBe("/v2/user");
  });

  test("encodes path parameters and serializes JSON bodies", async () => {
    const mock = makeFetch([jsonResponse({ id: "key_2" })]);
    const client = createClient({ fetch: mock.fetch });
    const created = await client.addKey("addr 1", { name: "second", read: true, write: true });

    expect(created.id).toBe("key_2");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe("/v2/addresses/addr%201/keys");
    expect(call?.body).toBe(JSON.stringify({ name: "second", read: true, write: true }));
  });

  test("passes optional query parameters for listing inputs", async () => {
    const mock = makeFetch([jsonResponse({ list: [] })]);
    const client = createClient({ fetch: mock.fetch });
    await client.getAllInputs("inbox");

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/inputs");
    expect(url.searchParams.get("name")).toBe("inbox");
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([jsonResponse({ error: "slow down" }, 429, { "Retry-After": "0" }), jsonResponse(SAMPLE_KEY)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const key = await client.getKey("addr", "key_1");

    expect(key.name).toBe("primary");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 twice before failing with ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "down" }, 503),
      jsonResponse({ error: "down" }, 503),
      jsonResponse({ error: "down" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.getAllWorkflows()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError without retrying on a 404", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.deleteTrigger("missing")).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a successful response contains malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getAllDomains()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects unsafe path parameters before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.deleteAddress("../secret")).rejects.toThrow("Unsafe path parameter");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("send_email validates input and dispatches the SDK request", async () => {
    const mock = makeFetch([jsonResponse(undefined, 200)]);
    const tools = createTools({ fetch: mock.fetch });
    const send = tools.find((entry) => entry.name === "send_email");
    expect(send).toBeDefined();

    const parsed = send?.inputSchema.safeParse({ to: "a@b.c", from: "x@y.z", subject: "hi", text: "hello" });
    expect(parsed?.success).toBe(true);
    if (!parsed?.success || !send) return;

    await send.handler(parsed.data);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(new URL(call?.url ?? "").pathname).toBe("/v2/send");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ to: "a@b.c", from: "x@y.z", subject: "hi", text: "hello" });
  });

  test("send_email schema rejects unknown properties and a missing subject", () => {
    const send = findTool("send_email");
    expect(send?.inputSchema.safeParse({ to: "a@b.c", from: "x@y.z", subject: "hi", extra: 1 }).success).toBe(false);
    expect(send?.inputSchema.safeParse({ to: "a@b.c", from: "x@y.z" }).success).toBe(false);
  });

  test("update_address_key forwards path params and body", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_KEY)]);
    const tools = createTools({ fetch: mock.fetch });
    const update = tools.find((entry) => entry.name === "update_address_key");
    const parsed = update?.inputSchema.safeParse({ address: "addr", key: "k1", name: "renamed", read: false, write: true });
    expect(parsed?.success).toBe(true);
    if (!parsed?.success || !update) return;

    const result = (await update.handler(parsed.data)) as typeof SAMPLE_KEY;
    expect(result.id).toBe("key_1");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(url.pathname).toBe("/v2/addresses/addr/keys/k1");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ name: "renamed", read: false, write: true });
  });

  test("start_verification requires the matching email or sms field", async () => {
    const mock = makeFetch([jsonResponse({ id: "ver_1" }, 201)]);
    const tools = createTools({ fetch: mock.fetch });
    const start = tools.find((entry) => entry.name === "start_verification");

    expect(start?.inputSchema.safeParse({ type: "email" }).success).toBe(false);
    expect(start?.inputSchema.safeParse({ type: "sms", sms: "+15550001" }).success).toBe(true);
    if (!start) return;

    const result = (await start.handler({ type: "sms", sms: "+15550001" })) as { id: string };
    expect(result.id).toBe("ver_1");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ type: "sms", sms: "+15550001" });
  });

  test("every tool handler rejects input that fails its schema", async () => {
    const mock = makeFetch([]);
    let rejected = 0;
    for (const tool of MCP_TOOLS) {
      const outcome = await tool
        .handler({ bogus: true })
        .then(() => "resolved")
        .catch(() => "rejected");
      if (outcome === "rejected") rejected++;
    }
    expect(rejected).toBe(MCP_TOOLS.length);
    expect(mock.calls.length).toBe(0);
    expect(new MailscriptClient({ fetch: mock.fetch })).toBeInstanceOf(MailscriptClient);
  });
});
