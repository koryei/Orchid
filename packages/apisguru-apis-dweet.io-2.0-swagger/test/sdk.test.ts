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

const okDweet = {
  this: "succeeded",
  by: "dweeting",
  the: "dweet",
  with: [{ thing: "my-thing", created: "2024-01-01T00:00:00.000Z", content: { temp: 21 } }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /alert/{who}/when/{thing}/{condition}",
      "POST /dweet/for/{thing}",
      "POST /dweet/quietly/for/{thing}",
      "GET /get/alert/for/{thing}",
      "GET /get/dweets/for/{thing}",
      "GET /get/latest/dweet/for/{thing}",
      "GET /get/stored/alerts/for/{thing}",
      "GET /get/stored/dweets/for/{thing}",
      "GET /listen/for/dweets/from/{thing}",
      "GET /lock/{thing}",
      "GET /remove/alert/for/{thing}",
      "GET /remove/lock/{lock}",
      "GET /unlock/{thing}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("postDweet sends JSON content and forwards the key query param", async () => {
    const { fetch, calls } = mockFetch(() => json(okDweet));
    const client = new OrchidClient({ fetch });
    const result = await client.postDweet({ thing: "my-thing", key: "k-1", content: { temp: 21 } });
    expect(result.this).toBe("succeeded");
    const call = calls[0];
    if (!call) throw new Error("no call recorded");
    expect(call.method).toBe("POST");
    expect(call.url).toBe("https://dweet.io/dweet/for/my-thing?key=k-1");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("Accept")).toBe("application/json");
    expect(call.body).toBe(JSON.stringify({ temp: 21 }));
  });

  test("postDweetQuietly accepts a 204 response with no body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch });
    const result = await client.postDweetQuietly({ thing: "quiet-thing", content: "hello" });
    expect(result).toBeUndefined();
    const call = calls[0];
    if (!call) throw new Error("no call recorded");
    expect(call.url).toBe("https://dweet.io/dweet/quietly/for/quiet-thing");
  });

  test("createAlert expands every path parameter and keeps comma lists readable", async () => {
    const { fetch, calls } = mockFetch(() => json(okDweet));
    const client = new OrchidClient({ fetch });
    await client.createAlert({
      who: "a@example.com,b@example.com",
      thing: "my-thing",
      condition: "temp>20",
      key: "k-2",
    });
    const call = calls[0];
    if (!call) throw new Error("no call recorded");
    const url = new URL(call.url);
    expect(decodeURIComponent(url.pathname)).toBe(
      "/alert/a@example.com,b@example.com/when/my-thing/temp>20"
    );
    expect(url.pathname).toContain(",");
    expect(url.searchParams.get("key")).toBe("k-2");
  });

  test("getLatestDweet and getDweets encode the thing name", async () => {
    const { fetch, calls } = mockFetch(() => json(okDweet));
    const client = new OrchidClient({ fetch });
    await client.getLatestDweet({ thing: "a b/c" });
    await client.getDweets({ thing: "a b/c", key: "k-3" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/get/latest/dweet/for/a%20b%2Fc");
    const second = new URL(calls[1]?.url ?? "");
    expect(second.pathname).toBe("/get/dweets/for/a%20b%2Fc");
    expect(second.searchParams.get("key")).toBe("k-3");
  });

  test("stored reads forward date, hour and responseType", async () => {
    const { fetch, calls } = mockFetch(() => json(okDweet));
    const client = new OrchidClient({ fetch });
    await client.getStoredAlerts({
      thing: "my-thing",
      key: "k-4",
      date: "2024-01-01",
      hour: "13",
      responseType: "csv",
    });
    await client.getStoredDweets({ thing: "my-thing", key: "k-4", date: "2024-01-01" });
    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe("/get/stored/alerts/for/my-thing");
    expect(first.searchParams.get("date")).toBe("2024-01-01");
    expect(first.searchParams.get("hour")).toBe("13");
    expect(first.searchParams.get("responseType")).toBe("csv");
    const second = new URL(calls[1]?.url ?? "");
    expect(second.pathname).toBe("/get/stored/dweets/for/my-thing");
    expect(second.searchParams.has("hour")).toBe(false);
  });

  test("lock, unlock, removeAlert and removeLock hit their documented paths", async () => {
    const { fetch, calls } = mockFetch(() => json(okDweet));
    const client = new OrchidClient({ fetch });
    await client.lockThing({ thing: "my-thing", lock: "lock-1", key: "master" });
    await client.unlockThing({ thing: "my-thing", key: "master" });
    await client.removeAlert({ thing: "my-thing", key: "k-5" });
    await client.removeLock({ lock: "lock-1", key: "master" });
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      "/lock/my-thing",
      "/unlock/my-thing",
      "/remove/alert/for/my-thing",
      "/remove/lock/lock-1",
    ]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("lock")).toBe("lock-1");
    expect(new URL(calls[3]?.url ?? "").searchParams.get("key")).toBe("master");
  });

  test("getAlert sends the key and listenForDweets returns the raw stream text", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.startsWith("/listen/")
        ? new Response('{"thing":"my-thing"}\n{"thing":"my-thing"}\n', { status: 200 })
        : json(okDweet)
    );
    const client = new OrchidClient({ fetch });
    await client.getAlert({ thing: "my-thing", key: "k-6" });
    const stream = await client.listenForDweets({ thing: "my-thing" });
    expect(stream.split("\n").filter(Boolean)).toHaveLength(2);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("key")).toBe("k-6");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/listen/for/dweets/from/my-thing");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(okDweet)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getLatestDweet({ thing: "my-thing" })).resolves.toEqual(okDweet);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .unlockThing({ thing: "my-thing", key: "master" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getAlert({ thing: "my-thing", key: "k" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getDweets({ thing: "my-thing" })).rejects.toThrow("Malformed JSON response");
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
      client.getDweets({ thing: "my-thing" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols and path traversal", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/unlock/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient().buildUrl("/unlock/../admin")).toThrow("Path traversal blocked");
    expect(() => new OrchidClient().buildUrl("/unlock/a\\b")).toThrow("Path traversal blocked");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(okDweet));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getDweets({ thing: "my-thing" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects a missing path parameter", () => {
    const client = new OrchidClient();
    expect(() => client.expandPath("/unlock/{thing}", {})).toThrow("Missing path parameter: thing");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("post_dweet handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(okDweet));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "post_dweet");
    if (!tool) throw new Error("post_dweet tool missing");
    const result = await tool.handler({ thing: "my-thing", content: { temp: 1 } });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(okDweet);
    expect(calls[0]?.method).toBe("POST");
  });

  test("get_stored_dweets validates input and forwards query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(okDweet));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_stored_dweets", { thing: "my-thing", date: "nope" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_stored_dweets", {
      thing: "my-thing",
      key: "k-7",
      date: "2024-01-01",
      hour: "05",
    });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("date")).toBe("2024-01-01");
    expect(url.searchParams.get("hour")).toBe("05");
  });

  test("lock_thing reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 500, message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("lock_thing", {
      thing: "my-thing",
      lock: "lock-1",
      key: "master",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(okDweet)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
