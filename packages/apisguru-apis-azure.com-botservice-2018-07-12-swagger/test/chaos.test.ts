import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, parseRetryAfter, type Bot, type FetchLike } from "../src/client";
import { TokenProvider, createAuthorizedFetch } from "../src/auth";
import { createMcpServer } from "../src/mcp";

const CRLF = "\r\n";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Reply = Response | Error | "hang";

interface Route {
  /** Number of calls served before the route stops matching (Infinity by default). */
  times?: number;
  replies: Reply[];
}

/**
 * Stateful mock HTTP server: each route replays its scripted replies in order
 * and records every request it receives. Responses are cloned per call so a
 * retried request always receives a fresh, consumable body.
 */
function statefulFetch(routes: Route[]): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const cursors = routes.map(() => 0);
  const used = routes.map(() => 0);
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const index = routes.findIndex((route, i) => used[i]! < (route.times ?? Number.POSITIVE_INFINITY));
    if (index < 0) {
      throw new Error("stateful mock: no route left");
    }
    const route = routes[index]!;
    const cursor = cursors[index]!;
    const reply = route.replies[Math.min(cursor, route.replies.length - 1)]!;
    cursors[index] = cursor + 1;
    used[index] = used[index]! + 1;
    if (reply === "hang") {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted by timeout")));
      });
    }
    if (reply instanceof Error) {
      throw reply;
    }
    return reply.clone();
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function text(body: string, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body, { status, headers });
}

const BOT: Bot = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.BotService/botServices/mybot",
  location: "global",
  name: "mybot",
  properties: { displayName: "My Bot", msaAppId: "msa-app-id" },
  type: "Microsoft.BotService/botServices",
};

const BOT_PARAMS = { subscriptionId: "sub", resourceGroupName: "rg", resourceName: "mybot" };

describe("chaos: 429 rate limiting and Retry-After backoff", () => {
  test("429 with delta-seconds Retry-After is retried then succeeds", async () => {
    const { fetch, calls } = statefulFetch([
      { times: 1, replies: [json({ error: { code: "429" } }, 429, { "Retry-After": "0" })] },
      { replies: [json(BOT)] },
    ]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    expect(await client.botsGet(BOT_PARAMS)).toEqual(BOT);
    expect(calls).toHaveLength(2);
  });

  test("429 with an HTTP-date Retry-After is clamped by maxDelayMs", async () => {
    const future = new Date(Date.now() + 60_000).toUTCString();
    const { fetch, calls } = statefulFetch([
      { times: 1, replies: [json({ error: { code: "429" } }, 429, { "Retry-After": future })] },
      { replies: [json(BOT)] },
    ]);
    const started = Date.now();
    const client = new OrchidClient({ fetch, maxRetries: 1, maxDelayMs: 5 });
    expect(await client.botsGet(BOT_PARAMS)).toEqual(BOT);
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("429 exhaustion surfaces ApiError with the parsed body", async () => {
    const { fetch, calls } = statefulFetch([
      { replies: [json({ error: { code: "429", message: "too many" } }, 429)] },
    ]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ error: { code: "429", message: "too many" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("malformed Retry-After falls back to exponential base delay", async () => {
    const { fetch, calls } = statefulFetch([
      { times: 1, replies: [json({ error: { code: "429" } }, 429, { "Retry-After": "soon-ish" })] },
      { replies: [json(BOT)] },
    ]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    expect(await client.botsGet(BOT_PARAMS)).toEqual(BOT);
    expect(calls).toHaveLength(2);
  });

  test("parseRetryAfter understands seconds, HTTP-dates, and garbage", () => {
    const now = Date.parse("2024-01-01T00:00:00Z");
    expect(parseRetryAfter("30", now)).toBe(30_000);
    expect(parseRetryAfter("0", now)).toBe(0);
    expect(parseRetryAfter("Mon, 01 Jan 2024 00:00:10 GMT", now)).toBe(10_000);
    expect(parseRetryAfter("Mon, 01 Jan 2024 00:00:10 GMT", now + 20_000)).toBe(0);
    expect(parseRetryAfter("nope", now)).toBeNull();
    expect(parseRetryAfter(null, now)).toBeNull();
    expect(parseRetryAfter("   ", now)).toBeNull();
  });
});

describe("chaos: transient 502/503/504 outages", () => {
  for (const status of [502, 503, 504]) {
    test(`${status} is retried and recovers`, async () => {
      const { fetch, calls } = statefulFetch([
        { times: 2, replies: [json({ error: { code: String(status) } }, status)] },
        { replies: [json({ value: [] })] },
      ]);
      const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
      expect(await client.operationsList()).toEqual({ value: [] });
      expect(calls).toHaveLength(3);
    });
  }

  test("network failure is retried and recovers", async () => {
    const { fetch, calls } = statefulFetch([
      { times: 1, replies: [new Error("ECONNRESET")] },
      { replies: [json(BOT)] },
    ]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    expect(await client.botsGet(BOT_PARAMS)).toEqual(BOT);
    expect(calls).toHaveLength(2);
  });

  test("persistent network failure rethrows the transport error", async () => {
    const { fetch, calls } = statefulFetch([{ replies: [new Error("ENOTFOUND")] }]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.botsGet(BOT_PARAMS)).rejects.toThrow("ENOTFOUND");
    expect(calls).toHaveLength(2);
  });

  test("500 is not retried", async () => {
    const { fetch, calls } = statefulFetch([{ replies: [json({ error: { code: "500" } }, 500)] }]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 500");
    expect(calls).toHaveLength(1);
  });

  test("maxRetries 0 disables retries entirely", async () => {
    const { fetch, calls } = statefulFetch([{ replies: [json({ error: { code: "503" } }, 503)] }]);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 503");
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: AbortController timeouts and cancellation", () => {
  test("per-attempt timeout aborts a hanging request", async () => {
    const { fetch } = statefulFetch([{ replies: ["hang"] }]);
    const client = new OrchidClient({ fetch, timeoutMs: 5, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("aborted");
  });

  test("caller abort during retry backoff rejects promptly", async () => {
    const { fetch } = statefulFetch([{ replies: [json({ error: { code: "503" } }, 503)] }]);
    const controller = new AbortController();
    const client = new OrchidClient({ fetch, baseDelayMs: 5_000, maxRetries: 3 });
    setTimeout(() => controller.abort(), 5);
    const started = Date.now();
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow();
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("pre-aborted signal never issues a request", async () => {
    const { fetch, calls } = statefulFetch([{ replies: [json(BOT)] }]);
    const controller = new AbortController();
    controller.abort();
    const client = new OrchidClient({ fetch });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("abort reason is preserved for callers", async () => {
    const { fetch } = statefulFetch([{ replies: ["hang"] }]);
    const controller = new AbortController();
    const client = new OrchidClient({ fetch, timeoutMs: 60_000, maxRetries: 0 });
    setTimeout(() => controller.abort(new Error("user cancelled")), 5);
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow(
      "user cancelled"
    );
  });
});

describe("chaos: malformed payloads and empty responses", () => {
  test("malformed JSON with a JSON content type is rejected", async () => {
    const { fetch } = statefulFetch([{ replies: [text('{"value": [', 200, { "Content-Type": "application/json" })] }]);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("non-JSON error body is preserved as raw text on ApiError", async () => {
    const { fetch } = statefulFetch([
      { replies: [text("<html>gateway timeout</html>", 400, { "Content-Type": "text/html" })] },
    ]);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<html>gateway timeout</html>");
    }
  });

  test("truncated JSON in an error response is surfaced as raw text", async () => {
    const { fetch } = statefulFetch([{ replies: [text('{"error":', 400, { "Content-Type": "application/json" })] }]);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe('{"error":');
    }
  });

  test("empty 204 body resolves to undefined for DELETE", async () => {
    const { fetch } = statefulFetch([{ replies: [new Response(null, { status: 204 })] }]);
    const client = new OrchidClient({ fetch });
    expect(await client.channelsDelete({ ...BOT_PARAMS, channelName: "EmailChannel" })).toBeUndefined();
  });

  test("empty 200 body resolves to undefined rather than throwing", async () => {
    const { fetch } = statefulFetch([{ replies: [new Response("", { status: 200 })] }]);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    expect(await client.operationsList()).toBeUndefined();
  });

  test("JSON null body is preserved", async () => {
    const { fetch } = statefulFetch([{ replies: [text("null", 200, { "Content-Type": "application/json" })] }]);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    expect(await client.operationsList()).toBeNull();
  });
});

describe("chaos: hostile inputs", () => {
  test("CRLF in a header value is rejected", async () => {
    const { fetch, calls } = statefulFetch([{ replies: [json(BOT)] }]);
    const client = new OrchidClient({ fetch, headers: { "X-Trace": `a${CRLF}Injected: 1` } });
    await expect(client.botsGet(BOT_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("CRLF in the bearer token is rejected", async () => {
    const { fetch } = statefulFetch([{ replies: [json(BOT)] }]);
    const client = new OrchidClient({ fetch, accessToken: `token${CRLF}X-Evil: 1` });
    await expect(client.botsGet(BOT_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("path traversal in a resource name is percent-encoded", async () => {
    const { fetch, calls } = statefulFetch([{ replies: [json(BOT)] }]);
    const client = new OrchidClient({ fetch });
    await client.botsGet({ subscriptionId: "sub", resourceGroupName: "rg", resourceName: "../../etc/passwd" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).not.toContain("/etc/passwd");
    expect(url.pathname.endsWith("..%2F..%2Fetc%2Fpasswd")).toBe(true);
  });

  test("protocol-relative paths cannot escape the API origin", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    const url = client.buildUrl("//evil.test/steal");
    expect(url.host).toBe("management.azure.com");
    expect(url.protocol).toBe("https:");
  });

  test("non-HTTP protocols are rejected", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.BotService/operations")).toThrow(
      "Unsupported protocol"
    );
  });

  test("prototype-pollution payloads stay inert on parse", async () => {
    const { fetch } = statefulFetch([
      { replies: [text('{"__proto__":{"polluted":true},"value":[]}', 200, { "Content-Type": "application/json" })] },
    ]);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const result: unknown = await client.operationsList();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    const record = result as Record<string, unknown>;
    expect(Object.keys(record)).toEqual(["__proto__", "value"]);
    expect(record.value).toEqual([]);
  });

  test("empty path parameter is rejected before any request", async () => {
    const { fetch, calls } = statefulFetch([{ replies: [json(BOT)] }]);
    const client = new OrchidClient({ fetch });
    await expect(client.botsGet({ ...BOT_PARAMS, subscriptionId: "" })).rejects.toThrow(
      "Missing required path parameter"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("chaos: OAuth refresh race", () => {
  function deferred(): { promise: Promise<string>; resolve: (value: string) => void; reject: (err: Error) => void } {
    let resolve: (value: string) => void = () => undefined;
    let reject: (err: Error) => void = () => undefined;
    const promise = new Promise<string>((res, rej) => {
      resolve = res;
      reject = rej;
    });
    return { promise, resolve, reject };
  }

  test("concurrent callers share exactly one refresh", async () => {
    const gate = deferred();
    let refreshes = 0;
    const provider = new TokenProvider({
      refresh: () => {
        refreshes += 1;
        return gate.promise;
      },
    });
    const waiters = Array.from({ length: 50 }, () => provider.getToken());
    expect(refreshes).toBe(1);
    gate.resolve("token-a");
    expect(await Promise.all(waiters)).toEqual(Array.from({ length: 50 }, () => "token-a"));
    expect(refreshes).toBe(1);
    expect(provider.refreshCount).toBe(1);
  });

  test("cached token is reused until expiry", async () => {
    let clock = 0;
    let refreshes = 0;
    const provider = new TokenProvider({
      refresh: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
      ttlMs: 100,
      now: () => clock,
    });
    expect(await provider.getToken()).toBe("token-1");
    clock = 99;
    expect(await provider.getToken()).toBe("token-1");
    clock = 100;
    expect(await provider.getToken()).toBe("token-2");
    expect(refreshes).toBe(2);
  });

  test("failed refresh rejects every waiter and allows a retry", async () => {
    const gate = deferred();
    let attempts = 0;
    const provider = new TokenProvider({
      refresh: () => {
        attempts += 1;
        if (attempts === 1) {
          return gate.promise;
        }
        return Promise.resolve("token-recovered");
      },
    });
    const first = provider.getToken().catch((error: unknown) => error);
    const second = provider.getToken().catch((error: unknown) => error);
    gate.reject(new Error("identity provider down"));
    const firstResult = await first;
    const secondResult = await second;
    expect(firstResult instanceof Error ? firstResult.message : "").toBe("identity provider down");
    expect(secondResult instanceof Error ? secondResult.message : "").toBe("identity provider down");
    expect(await provider.getToken()).toBe("token-recovered");
    expect(attempts).toBe(2);
  });

  test("invalidate with a stale expected token is a no-op", async () => {
    let refreshes = 0;
    const provider = new TokenProvider({
      refresh: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    expect(await provider.getToken()).toBe("token-1");
    provider.invalidate("token-0");
    expect(await provider.getToken()).toBe("token-1");
    provider.invalidate("token-1");
    expect(await provider.getToken()).toBe("token-2");
  });

  test("authorized fetch attaches the bearer token", async () => {
    const { fetch, calls } = statefulFetch([{ replies: [json(BOT)] }]);
    const provider = new TokenProvider({ refresh: async () => "oauth-token" });
    const authorized = createAuthorizedFetch({ tokenProvider: provider, fetch });
    await authorized("https://management.azure.com/providers/Microsoft.BotService/operations");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer oauth-token");
  });

  test("401 triggers a single-flight refresh and one replay", async () => {
    let refreshes = 0;
    const provider = new TokenProvider({
      refresh: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    const { fetch, calls } = statefulFetch([
      { times: 1, replies: [json({ error: { code: "401" } }, 401)] },
      { replies: [json(BOT)] },
    ]);
    const authorized = createAuthorizedFetch({ tokenProvider: provider, fetch });
    const response = await authorized("https://management.azure.com/providers/Microsoft.BotService/operations");
    expect(response.status).toBe(200);
    expect(calls.map((call) => call.headers.get("Authorization"))).toEqual([
      "Bearer token-1",
      "Bearer token-2",
    ]);
    expect(refreshes).toBe(2);
  });

  test("concurrent 401s collapse into one refresh", async () => {
    let refreshes = 0;
    const provider = new TokenProvider({
      refresh: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    const { fetch } = statefulFetch([
      { times: 5, replies: [json({ error: { code: "401" } }, 401)] },
      { replies: [json(BOT)] },
    ]);
    const authorized = createAuthorizedFetch({ tokenProvider: provider, fetch });
    const results = await Promise.all(
      Array.from({ length: 5 }, () => authorized("https://management.azure.com/providers/Microsoft.BotService/operations"))
    );
    expect(results.every((response) => response.status === 200)).toBe(true);
    expect(refreshes).toBe(2);
  });

  test("custom header name is honoured", async () => {
    const { fetch, calls } = statefulFetch([{ replies: [json(BOT)] }]);
    const provider = new TokenProvider({ refresh: async () => "custom-token" });
    const authorized = createAuthorizedFetch({ tokenProvider: provider, fetch, headerName: "X-Auth" });
    await authorized("https://management.azure.com/providers/Microsoft.BotService/operations");
    expect(calls[0]?.headers.get("X-Auth")).toBe("Bearer custom-token");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });
});

describe("chaos: MCP server resilience", () => {
  test("handler failures are reported as tool errors, never thrown", async () => {
    const { fetch } = statefulFetch([{ replies: [json({ error: { code: "500" } }, 500)] }]);
    const server = createMcpServer(new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 0 }));
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("malformed JSON surfaces as an MCP error result", async () => {
    const { fetch } = statefulFetch([{ replies: [text("{", 200, { "Content-Type": "application/json" })] }]);
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });

  test("strict schemas reject unknown keys and bad channel names", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: async () => json(BOT) }));
    const extra = await server.callTool("bots_get", { ...BOT_PARAMS, extra: true });
    expect(extra.isError).toBe(true);
    const badChannel = await server.callTool("channels_get", { ...BOT_PARAMS, channelName: "NotAChannel" });
    expect(badChannel.isError).toBe(true);
    expect(badChannel.content[0]?.text).toContain("Invalid input");
  });

  test("empty 204 result is serialized as null", async () => {
    const { fetch } = statefulFetch([{ replies: [new Response(null, { status: 204 })] }]);
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("bot_connection_delete", {
      ...BOT_PARAMS,
      connectionName: "myconn",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("unknown tool names are rejected with an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: async () => json(BOT) }));
    const result = await server.callTool("nope", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unknown tool");
  });
});
