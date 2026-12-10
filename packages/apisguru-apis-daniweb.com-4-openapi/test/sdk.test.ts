/**
 * Stateful mock HTTP tests for the DaniWeb Connect SDK and MCP server.
 */
import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DaniWebClient,
  ENDPOINTS,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  callTool,
  createMcpServer,
} from "../src/index";
import type { FormFields } from "../src/index";

interface Recorded {
  readonly body: string;
  readonly headers: Headers;
  readonly method: string;
  readonly url: string;
}

interface MockOptions {
  readonly status?: number;
  readonly payload?: unknown;
  readonly retryAfter?: string;
}

type FetchLike = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

function asFetch(impl: FetchLike): typeof globalThis.fetch {
  return impl as unknown as typeof globalThis.fetch;
}

/** A deterministic fetch double that records every request it receives. */
function createMockFetch(options: MockOptions = {}): {
  fetch: typeof globalThis.fetch;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const status = options.status ?? 200;
  const payload = options.payload ?? { data: [{ id: 1 }], success: true };
  const impl: FetchLike = async (input, init) => {
    const headers = new Headers(init?.headers);
    let body = "";
    const raw = init?.body;
    if (typeof raw === "string") {
      body = raw;
    } else if (raw instanceof URLSearchParams) {
      body = raw.toString();
    } else if (typeof FormData !== "undefined" && raw instanceof FormData) {
      const parts: string[] = [];
      for (const [key, value] of raw.entries()) parts.push(`${key}=${String(value)}`);
      body = parts.join("&");
    }
    calls.push({ body, headers, method: init?.method ?? "GET", url: String(input) });
    const responseHeaders = new Headers({ "Content-Type": "application/json" });
    if (options.retryAfter) responseHeaders.set("Retry-After", options.retryAfter);
    return new Response(typeof payload === "string" ? payload : JSON.stringify(payload), {
      status,
      headers: responseHeaders,
    });
  };
  return { fetch: asFetch(impl), calls };
}

describe("SDK endpoint manifest", () => {
  test("exposes every DaniWeb Connect operation with unique keys", () => {
    expect(SDK_ENDPOINTS.length).toBe(67);
    expect(MCP_TOOLS.length).toBe(67);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(67);
    expect(keys.has("GET /users/~")).toBe(true);
    expect(keys.has("PATCH /groups/messages/{ID}/metadata")).toBe(false);
    const toolKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const key of keys) {
      expect(toolKeys.has(key)).toBe(true);
    }
  });
});

describe("DaniWebClient", () => {
  test("sends a GET with query parameters and bearer auth", async () => {
    const mock = createMockFetch({ payload: { data: [{ id: 7 }], pagination: { total_records: 1 } } });
    const client = new DaniWebClient({ token: "secret-token", fetch: mock.fetch });
    const result = await client.getApps({ offset: 10, limit: 5 });
    expect(result.data).toEqual([{ id: 7 }]);
    expect(mock.calls.length).toBe(1);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url).toBe("https://www.daniweb.com/connect/api/v4/apps?offset=10&limit=5");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("serializes array path parameters as comma separated values", async () => {
    const mock = createMockFetch();
    const client = new DaniWebClient({ fetch: mock.fetch });
    await client.getConversationsMessages([4, 5], { limit: 20, record_seen: true });
    expect(mock.calls[0]?.url).toBe(
      "https://www.daniweb.com/connect/api/v4/conversations/4,5/messages?limit=20&record_seen=true",
    );
  });

  test("rejects unsafe path parameters before hitting the network", async () => {
    const mock = createMockFetch();
    const client = new DaniWebClient({ fetch: mock.fetch });
    await expect(client.getUsersById("../admin")).rejects.toThrow("Unsafe path parameter");
    expect(mock.calls.length).toBe(0);
  });

  test("builds multipart form bodies for write operations", async () => {
    const mock = createMockFetch({ payload: { data: { id: 11 }, success: true } });
    const client = new DaniWebClient({ token: async () => "async-token", fetch: mock.fetch });
    const form: FormFields = { archived_status: true };
    const result = await client.patchConversationsIdStatuses(42, form);
    expect(result.data).toEqual({ id: 11 });
    const call = mock.calls[0];
    expect(call?.method).toBe("PATCH");
    expect(call?.url).toBe("https://www.daniweb.com/connect/api/v4/conversations/42/statuses");
    expect(call?.body).toBe("archived_status=true");
    expect(call?.headers.get("Authorization")).toBe("Bearer async-token");
  });

  test("retries 503 responses and then succeeds", async () => {
    let attempts = 0;
    const impl: FetchLike = async () => {
      attempts += 1;
      if (attempts === 1) {
        return new Response("{}", { status: 503, headers: { "Retry-After": "0" } });
      }
      return new Response(JSON.stringify({ data: [] }), { status: 200 });
    };
    const client = new DaniWebClient({
      fetch: asFetch(impl),
      baseDelayMs: 1,
      maxRetries: 2,
    });
    const result = await client.getWebhooks();
    expect(result.data).toEqual([]);
    expect(attempts).toBe(2);
  });

  test("surfaces API errors with status and body", async () => {
    const mock = createMockFetch({ status: 401, payload: { error: "Not authorized" } });
    const client = new DaniWebClient({ fetch: mock.fetch, maxRetries: 0 });
    await expect(client.getUsersMe()).rejects.toBeInstanceOf(ApiError);
    await expect(client.getUsersMe()).rejects.toThrow("Not authorized");
  });

  test("rejects malformed JSON on a successful response", async () => {
    const mock = createMockFetch({ status: 200, payload: "{not json" });
    const client = new DaniWebClient({ fetch: mock.fetch, maxRetries: 0 });
    await expect(client.getIndustries()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks header injection via CRLF sequences", async () => {
    const mock = createMockFetch();
    const client = new DaniWebClient({ fetch: mock.fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getGroups()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("blocks requests that would leave the configured origin", async () => {
    const mock = createMockFetch();
    const client = new DaniWebClient({ baseUrl: "https://www.daniweb.com", fetch: mock.fetch });
    await expect(client.getGroups()).resolves.toBeDefined();
    const protocolClient = new DaniWebClient({ baseUrl: "ftp://example.com", fetch: mock.fetch });
    await expect(protocolClient.getGroups()).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("every tool has a strict schema and an executable handler", () => {
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected_field: 1 }).success).toBe(false);
    }
  });

  test("calls a read tool through the MCP server facade", async () => {
    const mock = createMockFetch({ payload: { data: { id: 3 } } });
    const server = createMcpServer(new DaniWebClient({ fetch: mock.fetch }));
    const result = await server.callTool("users_me", {});
    expect(result).toEqual({ data: { id: 3 } });
    expect(mock.calls[0]?.url).toBe("https://www.daniweb.com/connect/api/v4/users/~");
  });

  test("validates arguments and forwards form fields for a write tool", async () => {
    const mock = createMockFetch({ payload: { data: { parsed: "<p>hi</p>" } } });
    const client = new DaniWebClient({ fetch: mock.fetch });
    const result = await callTool(client, "markdown_parse", { text_raw: "hi", text_emoticons: false });
    expect(result).toEqual({ data: { parsed: "<p>hi</p>" } });
    expect(mock.calls[0]?.method).toBe("POST");
    expect(mock.calls[0]?.body).toBe("text_raw=hi&text_emoticons=false");
  });

  test("rejects missing required arguments and unknown tools", async () => {
    const mock = createMockFetch();
    const client = new DaniWebClient({ fetch: mock.fetch });
    await expect(callTool(client, "markdown_parse", {})).rejects.toThrow();
    await expect(callTool(client, "does_not_exist", {})).rejects.toThrow("Unknown MCP tool");
    expect(mock.calls.length).toBe(0);
  });

  test("routes metadata writes to the message endpoint", async () => {
    const mock = createMockFetch({ payload: { data: {}, success: true } });
    const client = new DaniWebClient({ fetch: mock.fetch });
    await callTool(client, "messages_metadata_create", {
      ID: 9,
      metadata_0_key: "color",
      "metadata_0_values[]": ["red", "blue"],
    });
    expect(mock.calls[0]?.url).toBe("https://www.daniweb.com/connect/api/v4/messages/9/metadata");
    expect(mock.calls[0]?.body).toBe("metadata_0_key=color&metadata_0_values[]=red&metadata_0_values[]=blue");
  });

  test("exposes the webhook registration tool with enum validation", async () => {
    const mock = createMockFetch({ payload: { data: { id: 2 }, success: true } });
    const client = new DaniWebClient({ fetch: mock.fetch });
    await callTool(client, "webhooks_create", {
      name: "hook",
      event: "conversation_message",
      uri: "https://example.com/hook",
    });
    expect(mock.calls[0]?.method).toBe("POST");
    await expect(
      callTool(client, "webhooks_create", { name: "hook", event: "bogus", uri: "https://example.com" }),
    ).rejects.toThrow();
  });

  test("omits undefined query parameters", async () => {
    const mock = createMockFetch();
    const client = new DaniWebClient({ fetch: mock.fetch });
    await callTool(client, "conversations_statuses", { filter: "new" });
    expect(mock.calls[0]?.url).toBe("https://www.daniweb.com/connect/api/v4/conversations/statuses?filter=new");
  });

  test("deletes a webhook by numeric id", async () => {
    const mock = createMockFetch({ payload: { success: true } });
    const client = new DaniWebClient({ fetch: mock.fetch });
    await callTool(client, "webhooks_delete", { ID: 15 });
    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(mock.calls[0]?.url).toBe("https://www.daniweb.com/connect/api/v4/webhooks/15");
  });

  test("every endpoint constant is reachable through a tool", () => {
    const toolKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of Object.values(ENDPOINTS)) {
      expect(toolKeys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
  });
});
