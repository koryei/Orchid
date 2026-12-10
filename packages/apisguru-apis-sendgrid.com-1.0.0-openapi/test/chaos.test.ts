import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  TimeoutError,
  createClient,
  fillPath,
  type FetchLike,
} from "../src/client";
import { createMcpServer, createMcpTools, toolInputSchema } from "../src/mcp";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | null;
  at: number;
}

type Handler = (call: Recorded, index: number) => Response | Promise<Response>;

/** Stateful mock HTTP server: records every call and replays scripted responses. */
function mockServer(handler: Handler): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const raw = input instanceof Request ? input.url : String(input);
    const call: Recorded = {
      url: new URL(raw),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
      at: Date.now(),
    };
    calls.push(call);
    return handler(call, calls.length - 1);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function delay<T>(ms: number, value: T): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}

describe("chaos: rate limiting", () => {
  test("429 honours numeric Retry-After seconds before retrying", async () => {
    const { fetch, calls } = mockServer((_call, index) =>
      index === 0 ? json({ errors: ["slow down"] }, 429, { "Retry-After": "0.05" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const res = await client.get("/stats");
    expect(res.data).toEqual({ ok: true });
    expect(calls).toHaveLength(2);
    expect(calls[1]!.at - calls[0]!.at).toBeGreaterThanOrEqual(40);
  });

  test("429 accepts an HTTP-date Retry-After header", async () => {
    const date = new Date(Date.now() + 40).toUTCString();
    const { fetch, calls } = mockServer((_call, index) =>
      index === 0 ? json({}, 429, { "Retry-After": date }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1, maxDelayMs: 500 });
    await client.get("/stats");
    expect(calls).toHaveLength(2);
  });

  test("exhausted 429 retries surface ApiError with the rate-limit body", async () => {
    const { fetch, calls } = mockServer(() => json({ errors: ["too many"] }, 429, { "Retry-After": "0" }));
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    const error = await client.get("/stats").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ errors: ["too many"] });
    }
    expect(calls).toHaveLength(3);
  });
});

describe("chaos: transient outages", () => {
  for (const status of [502, 503, 504]) {
    test(`${status} is retried until the upstream recovers`, async () => {
      const { fetch, calls } = mockServer((_call, index) =>
        index < 2 ? json({ errors: ["upstream"] }, status) : json({ recovered: true })
      );
      const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
      const res = await client.get("/subusers");
      expect(res.data).toEqual({ recovered: true });
      expect(calls).toHaveLength(3);
    });
  }

  test("network errors are retried and then succeed", async () => {
    let attempts = 0;
    const fetch: FetchLike = async () => {
      attempts += 1;
      if (attempts < 3) {
        throw new TypeError("fetch failed");
      }
      return json({ ok: true });
    };
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.get("/ips")).resolves.toMatchObject({ data: { ok: true } });
    expect(attempts).toBe(3);
  });

  test("4xx client errors are never retried", async () => {
    const { fetch, calls } = mockServer(() => json({ errors: ["bad key"] }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.get("/user/profile")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: timeouts and cancellation", () => {
  test("a hanging upstream aborts with TimeoutError after the per-attempt timeout", async () => {
    const fetch: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = new OrchidClient({ fetch, timeoutMs: 20, maxRetries: 0 });
    const error = await client.get("/stats").catch((err: unknown) => err);
    expect(error instanceof TimeoutError).toBe(true);
    if (error instanceof TimeoutError) {
      expect(error.timeoutMs).toBe(20);
    }
  });

  test("a caller AbortController cancels an in-flight request", async () => {
    const controller = new AbortController();
    const fetch: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        setTimeout(() => controller.abort(), 5);
      });
    const client = new OrchidClient({ fetch, maxRetries: 0, timeoutMs: 1000 });
    const error = await client.get("/stats", { signal: controller.signal }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.name).toBe("AbortError");
    }
  });

  test("an already-aborted signal short-circuits before any fetch", async () => {
    const { fetch, calls } = mockServer(() => json({}));
    const controller = new AbortController();
    controller.abort();
    const client = new OrchidClient({ fetch });
    await expect(client.get("/stats", { signal: controller.signal })).rejects.toThrow("aborted");
    expect(calls).toHaveLength(0);
  });

  test("aborting during backoff stops retries immediately", async () => {
    const controller = new AbortController();
    const { fetch, calls } = mockServer(() => {
      controller.abort();
      return json({}, 503, { "Retry-After": "5" });
    });
    const client = new OrchidClient({ fetch, maxRetries: 3, maxDelayMs: 5000 });
    const started = Date.now();
    await expect(client.get("/stats", { signal: controller.signal })).rejects.toThrow();
    expect(Date.now() - started).toBeLessThan(1000);
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: malformed payloads", () => {
  test("truncated JSON on a 200 response raises ApiError", async () => {
    const { fetch } = mockServer(
      () => new Response('{"result": [', { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.get("/scopes").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
    }
  });

  test("malformed JSON on an error response keeps the raw text body", async () => {
    const { fetch } = mockServer(
      () => new Response("<html>oops", { status: 500, headers: { "Content-Type": "application/json" } })
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.get("/scopes").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>oops");
    }
  });

  test("an empty 204 response yields undefined data", async () => {
    const { fetch } = mockServer(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const res = await client.delete("/suppression/blocks");
    expect(res.status).toBe(204);
    expect(res.data).toBeUndefined();
  });

  test("a whitespace-only 200 body yields undefined data", async () => {
    const { fetch } = mockServer(() => new Response("  \n ", { status: 200 }));
    const client = new OrchidClient({ fetch });
    const res = await client.get("/stats");
    expect(res.data).toBeUndefined();
  });

  test("non-JSON text bodies are returned verbatim", async () => {
    const { fetch } = mockServer(() => new Response("id,clicks\n1,10", { status: 200 }));
    const client = new OrchidClient({ fetch });
    const res = await client.get<string>("/marketing/stats/singlesends/export");
    expect(res.data).toBe("id,clicks\n1,10");
  });
});

describe("chaos: OAuth refresh races", () => {
  test("concurrent 401s trigger exactly one single-flight refresh", async () => {
    let refreshes = 0;
    const fetch: FetchLike = async (input, init) => {
      const headers = new Headers(init?.headers);
      if (headers.get("Authorization") !== "Bearer fresh") {
        return json({ errors: ["expired"] }, 401);
      }
      return json({ path: new URL(String(input)).pathname });
    };
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      oauth: {
        refresh: async () => {
          refreshes += 1;
          await delay(10, null);
          return "fresh";
        },
      },
    });
    const results = await Promise.all([
      client.get("/stats"),
      client.get("/ips"),
      client.get("/subusers"),
      client.get("/scopes"),
    ]);
    expect(refreshes).toBe(1);
    expect(results.map((res) => (res.data as { path: string }).path)).toEqual([
      "/v3/stats",
      "/v3/ips",
      "/v3/subusers",
      "/v3/scopes",
    ]);
  });

  test("a failed refresh clears the pending promise so the next call retries", async () => {
    let attempts = 0;
    const client = new OrchidClient({
      fetch: async () => json({ ok: true }),
      maxRetries: 0,
      oauth: {
        refresh: async () => {
          attempts += 1;
          if (attempts === 1) {
            throw new Error("refresh failed");
          }
          return "good";
        },
      },
    });
    await expect(client.get("/stats")).rejects.toThrow("refresh failed");
    const res = await client.get("/stats");
    expect(res.data).toEqual({ ok: true });
    expect(attempts).toBe(2);
  });

  test("a refreshed token is reused for subsequent calls", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockServer(() => json({ ok: true }));
    const client = new OrchidClient({
      fetch,
      oauth: {
        refresh: async () => {
          refreshes += 1;
          return `token-${refreshes}`;
        },
      },
    });
    await client.get("/stats");
    await client.get("/ips");
    expect(refreshes).toBe(1);
    expect(calls[0]!.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]!.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("a 401 after refresh retries the request exactly once", async () => {
    let seen = 0;
    const fetch: FetchLike = async () => {
      seen += 1;
      return seen === 1 ? json({}, 401) : json({ ok: true });
    };
    const client = new OrchidClient({ fetch, maxRetries: 0, oauth: { refresh: async () => "t" } });
    const res = await client.get("/stats");
    expect(res.data).toEqual({ ok: true });
    expect(seen).toBe(2);
  });
});

describe("chaos: hostile input", () => {
  test("CRLF header injection is rejected before fetch", async () => {
    const { fetch, calls } = mockServer(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "value\r\nInjected: 1" } });
    await expect(client.get("/stats")).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("path traversal outside the API base path is blocked", () => {
    const client = new OrchidClient({ baseUrl: "https://api.test/v3" });
    expect(() => client.buildUrl("/../../etc/passwd")).toThrow("Path traversal");
  });

  test("non-http protocols are rejected", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/stats")).toThrow(
      "Unsupported protocol"
    );
  });

  test("prototype keys in path params never leak into template lookup", () => {
    expect(() => fillPath("/templates/{template_id}", {})).toThrow("Missing required path parameter: template_id");
    expect(fillPath("/templates/{template_id}", { template_id: "a b" })).toBe("/templates/a%20b");
  });

  test("MCP schema rejects prototype-polluting keys", () => {
    const polluted: Record<string, unknown> = JSON.parse('{"__proto__": "x"}');
    expect(toolInputSchema.safeParse({ path: polluted }).success).toBe(false);
    expect(toolInputSchema.safeParse({ query: { constructor: "x" } }).success).toBe(false);
    expect(toolInputSchema.safeParse({ path: { id: 1 } }).success).toBe(true);
    expect(toolInputSchema.safeParse({ unexpected: true }).success).toBe(false);
  });

  test("MCP handler surfaces timeouts as tool errors", async () => {
    const fetch: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const tools = createMcpTools(new OrchidClient({ fetch, timeoutMs: 10, maxRetries: 0 }));
    const tool = tools.find((entry) => entry.path === "/stats" && entry.method === "GET");
    if (!tool) {
      throw new Error("GET /stats tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("timed out");
  });

  test("MCP server dispatches concurrent calls independently", async () => {
    const { fetch, calls } = mockServer((call) => json({ path: call.url.pathname }));
    const server = createMcpServer(createClient({ fetch }));
    const [a, b] = await Promise.all([server.callTool("get_stats", {}), server.callTool("get_ips", {})]);
    expect(JSON.parse(a.content[0]?.text ?? "{}")).toEqual({ path: "/v3/stats" });
    expect(JSON.parse(b.content[0]?.text ?? "{}")).toEqual({ path: "/v3/ips" });
    expect(calls).toHaveLength(2);
  });
});
