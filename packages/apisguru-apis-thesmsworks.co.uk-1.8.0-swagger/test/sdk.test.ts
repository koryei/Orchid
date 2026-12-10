import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type MessageResponse,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json;charset=UTF-8", ...headers },
  });
}

const MESSAGE: MessageResponse = {
  messageid: "1",
  content: "hi",
  created: "Wed Jul 19 2017 20:53:46 GMT+0100 (BST)",
  customerid: "0fca8c3c-6cbc-11e7-8154-a6006ad3dba0",
  destination: 447777777777,
  modified: "Wed Jul 19 2017 20:53:49 GMT+0100 (BST)",
  schedule: "Wed Jul 19 2017 20:53:45 GMT+0100 (BST)",
  sender: "YourCompany",
  status: "DELIVERED",
  tag: "campaign2",
};

const SPEC_PATHS = [
  "POST /batch/any",
  "POST /batch/schedule",
  "POST /batch/send",
  "GET /batch/{batchid}",
  "DELETE /batches/schedule/{batchid}",
  "GET /credits/balance",
  "POST /message/flash",
  "POST /message/schedule",
  "POST /message/send",
  "POST /messages",
  "POST /messages/failed",
  "POST /messages/inbox",
  "GET /messages/schedule",
  "DELETE /messages/schedule/{messageid}",
  "DELETE /messages/{messageid}",
  "GET /messages/{messageid}",
  "GET /utils/errors/{errorcode}",
  "GET /utils/test",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(SPEC_PATHS);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getCreditsBalance sends the JWT header and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ credits: 180 }));
    const client = new OrchidClient({ fetch, token: "jwt-token" });
    const result = await client.getCreditsBalance();
    expect(result).toEqual({ credits: 180 });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.thesmsworks.co.uk/v1/credits/balance");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("jwt-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sendMessage posts a JSON body to /message/send", async () => {
    const payload = { messageid: "123", status: "SENT", credits: 180, creditsUsed: 1 };
    const { fetch, calls } = mockFetch(() => json(payload, 201));
    const client = createClient({ fetch });
    const result = await client.sendMessage({
      sender: "YourCompany",
      destination: "447777777777",
      content: "Hello",
    });
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://api.thesmsworks.co.uk/v1/message/send");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      sender: "YourCompany",
      destination: "447777777777",
      content: "Hello",
    });
  });

  test("path parameters are URL-encoded and never escape the base origin", async () => {
    const { fetch, calls } = mockFetch(() => json({ messageid: "1", status: "DELETED" }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/v1/" });
    await client.deleteMessage("a b/c");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v1/messages/a%20b%2Fc");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("queryMessages posts search criteria to /messages", async () => {
    const { fetch, calls } = mockFetch(() => json([MESSAGE]));
    const client = new OrchidClient({ fetch });
    const rows = await client.queryMessages({ status: "INCOMING", limit: 10, unread: true });
    expect(rows).toHaveLength(1);
    expect(rows[0]?.messageid).toBe("1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      status: "INCOMING",
      limit: 10,
      unread: true,
    });
    expect(calls[0]?.url).toBe("https://api.thesmsworks.co.uk/v1/messages");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([MESSAGE])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getBatch("b1");
    expect(result).toHaveLength(1);
    expect(result[0]?.messageid).toBe("1");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getCustomerId().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listScheduledMessages()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getErrorSample("101")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.cancelScheduledMessage("m1", { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects non-HTTP base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/utils/test")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(SPEC_PATHS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_credits_balance handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ credits: 42 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_credits_balance");
    if (!tool) {
      throw new Error("get_credits_balance tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"credits\":42}");
  });

  test("send_message validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("send_message", { content: "hi" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("send_message", {
      sender: "YourCompany",
      destination: "447777777777",
      content: "hi",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("get_message passes the message id through to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json(MESSAGE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_message", { messageid: "m9" });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url).toBe("https://api.thesmsworks.co.uk/v1/messages/m9");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SPEC_PATHS.length);
  });
});
