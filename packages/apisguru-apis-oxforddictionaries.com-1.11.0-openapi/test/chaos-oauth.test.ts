import { afterEach, describe, expect, test } from "bun:test";
import { RefreshingAuth, tokenProvider, type TokenSet } from "../src/auth";
import { ApiError, OxfordDictionariesClient, type ClientOptions } from "../src/client";
import { createMcpServer } from "../src/mcp";

const servers: { url: string; calls: () => number; stop: () => Promise<void> }[] = [];

afterEach(async () => {
  while (servers.length > 0) {
    const server = servers.pop();
    if (server) {
      await server.stop();
    }
  }
});

function startServer(handler: (call: number, request: Request) => Response | Promise<Response>) {
  let seen = 0;
  const server = Bun.serve({
    port: 0,
    development: false,
    fetch: (request: Request) => {
      seen += 1;
      return handler(seen, request);
    },
  });
  const entry = {
    url: `http://127.0.0.1:${server.port}/api/v1`,
    calls: () => seen,
    stop: () => server.stop(true),
  };
  servers.push(entry);
  return entry;
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function clientFor(url: string, extra: Partial<ClientOptions> = {}): OxfordDictionariesClient {
  return new OxfordDictionariesClient({
    baseUrl: url,
    maxRetries: 2,
    baseDelayMs: 1,
    maxDelayMs: 20,
    timeoutMs: 2_000,
    ...extra,
  });
}

describe("chaos: malformed and empty responses", () => {
  test("malformed JSON on a 200 response is rejected", async () => {
    const server = startServer(() => new Response("{not-json", { status: 200 }));
    await expect(clientFor(server.url, { maxRetries: 0 }).getFilters()).rejects.toThrow("Malformed JSON response");
  });

  test("malformed JSON on an error response keeps the raw text as the error body", async () => {
    const server = startServer(() => new Response("<html>bad gateway</html>", { status: 400 }));
    const error = await clientFor(server.url, { maxRetries: 0 }).getFilters().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("an empty 204 response resolves to undefined instead of throwing", async () => {
    const server = startServer(() => new Response(null, { status: 204 }));
    const filters = await clientFor(server.url).getFilters();
    expect(filters).toBeUndefined();
  });

  test("an empty 200 body also resolves to undefined", async () => {
    const server = startServer(() => new Response("", { status: 200 }));
    const entry = await clientFor(server.url).getEntry("en", "ace");
    expect(entry).toBeUndefined();
  });

  test("a truncated ReadableStream body is retried and then surfaces as an error", async () => {
    const server = startServer(() => {
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new TextEncoder().encode('{"results":'));
          controller.error(new Error("stream truncated"));
        },
      });
      return new Response(stream, { status: 200, headers: { "Content-Type": "application/json" } });
    });
    const error = await clientFor(server.url, { maxRetries: 1 }).getFilters().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(server.calls()).toBe(2);
  });

  test("a truncated stream followed by a healthy response recovers", async () => {
    const server = startServer((call) => {
      if (call === 1) {
        const stream = new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(new TextEncoder().encode('{"res'));
            controller.error(new Error("stream truncated"));
          },
        });
        return new Response(stream, { status: 200 });
      }
      return json({ results: { entries: ["definitions"] } });
    });
    const filters = await clientFor(server.url, { maxRetries: 2 }).getFilters();
    expect(filters.results?.entries).toEqual(["definitions"]);
    expect(server.calls()).toBe(2);
  });
});

describe("chaos: OAuth refresh races", () => {
  const token = (value: string, expiresIn: number): TokenSet => ({
    accessToken: value,
    expiresAt: Date.now() + expiresIn,
    refreshToken: `refresh-${value}`,
  });

  test("20 concurrent callers share exactly one refresh (single flight)", async () => {
    let refreshes = 0;
    const auth = new RefreshingAuth({
      refresh: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 20));
        return token(`access-${refreshes}`, 60_000);
      },
    });
    const results = await Promise.all(Array.from({ length: 20 }, () => auth.getToken()));
    expect(refreshes).toBe(1);
    expect(auth.refreshCount).toBe(1);
    expect(new Set(results)).toEqual(new Set(["access-1"]));
  });

  test("a fresh token is reused without refreshing again", async () => {
    let refreshes = 0;
    const auth = new RefreshingAuth({
      refresh: async () => {
        refreshes += 1;
        return token(`access-${refreshes}`, 60_000);
      },
    });
    await auth.getToken();
    await auth.getToken();
    await auth.getToken();
    expect(refreshes).toBe(1);
  });

  test("a token inside the expiry skew is refreshed", async () => {
    let now = 1_000_000;
    let refreshes = 0;
    const auth = new RefreshingAuth({
      now: () => now,
      skewMs: 30_000,
      initial: { accessToken: "stale", expiresAt: now + 10_000, refreshToken: "r0" },
      refresh: async () => {
        refreshes += 1;
        return { accessToken: `fresh-${refreshes}`, expiresAt: now + 3_600_000 };
      },
    });
    expect(await auth.getToken()).toBe("fresh-1");
    expect(refreshes).toBe(1);
    now += 1_000;
    expect(await auth.getToken()).toBe("fresh-1");
  });

  test("invalidate forces the next caller to refresh, still single flight", async () => {
    let refreshes = 0;
    const auth = new RefreshingAuth({
      refresh: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return token(`access-${refreshes}`, 60_000);
      },
    });
    await auth.getToken();
    auth.invalidate();
    const values = await Promise.all(Array.from({ length: 5 }, () => auth.getToken()));
    expect(refreshes).toBe(2);
    expect(new Set(values)).toEqual(new Set(["access-2"]));
  });

  test("a failed refresh is retried and then rejects every waiter", async () => {
    let attempts = 0;
    const auth = new RefreshingAuth({
      maxRefreshRetries: 1,
      retryDelayMs: 1,
      refresh: async () => {
        attempts += 1;
        throw new Error("refresh endpoint exploded");
      },
    });
    const settled = await Promise.allSettled(Array.from({ length: 4 }, () => auth.getToken()));
    expect(settled.every((result) => result.status === "rejected")).toBe(true);
    expect(attempts).toBe(2);
    expect(auth.token).toBeUndefined();
  });

  test("a refresh that succeeds on retry unblocks every waiter", async () => {
    let attempts = 0;
    const auth = new RefreshingAuth({
      maxRefreshRetries: 2,
      retryDelayMs: 1,
      refresh: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("transient refresh failure");
        }
        return token("recovered", 60_000);
      },
    });
    const values = await Promise.all(Array.from({ length: 6 }, () => auth.getToken()));
    expect(new Set(values)).toEqual(new Set(["recovered"]));
    expect(attempts).toBe(2);
  });

  test("the SDK sends the refreshed bearer token only once across two calls", async () => {
    const server = startServer(() => json({ results: {} }));
    let refreshes = 0;
    const auth = new RefreshingAuth({
      refresh: async () => {
        refreshes += 1;
        return token("bearer-1", 60_000);
      },
    });
    const client = clientFor(server.url, { accessToken: tokenProvider(auth) });
    await client.getFilters();
    await client.getFilters();
    expect(refreshes).toBe(1);
  });

  test("the Authorization header carries the bearer token", async () => {
    const seen: string[] = [];
    const server = startServer((_call, request) => {
      seen.push(request.headers.get("authorization") ?? "");
      return json({ results: {} });
    });
    const auth = new RefreshingAuth({ refresh: async () => token("abc123", 60_000) });
    await clientFor(server.url, { accessToken: () => auth.getToken() }).getFilters();
    expect(seen).toEqual(["Bearer abc123"]);
  });
});

describe("chaos: MCP tools under failure", () => {
  test("an MCP tool survives transient 503 responses through the SDK retries", async () => {
    const server = startServer((call) =>
      call < 3 ? json({ error: "unavailable" }, 503) : json({ results: { entries: ["definitions"] } })
    );
    const mcp = createMcpServer(clientFor(server.url, { maxRetries: 3 }));
    const result = await mcp.callTool("get_filters", {});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").results.entries).toEqual(["definitions"]);
    expect(server.calls()).toBe(3);
  });

  test("an exhausted 429 becomes an MCP error result prefixed with the status", async () => {
    const server = startServer(() => json({ error: "rate limited" }, 429, { "Retry-After": "0" }));
    const mcp = createMcpServer(clientFor(server.url, { maxRetries: 1 }));
    const result = await mcp.callTool("get_entry", { sourceLang: "en", wordId: "ace" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("malformed JSON surfaces as an MCP error result", async () => {
    const server = startServer(() => new Response("{oops", { status: 200 }));
    const mcp = createMcpServer(clientFor(server.url, { maxRetries: 0 }));
    const result = await mcp.callTool("get_languages", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });

  test("an empty 204 through an MCP tool yields an empty JSON object text", async () => {
    const server = startServer(() => new Response(null, { status: 204 }));
    const mcp = createMcpServer(clientFor(server.url));
    const result = await mcp.callTool("get_filters", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{}");
  });

  test("invalid tool input is rejected before any network call", async () => {
    const server = startServer(() => json({}));
    const mcp = createMcpServer(clientFor(server.url));
    const result = await mcp.callTool("get_entry", { sourceLang: "en", wordId: "../etc/passwd" });
    expect(result.isError).toBe(true);
    expect(server.calls()).toBe(0);
  });
});
