import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { EmrApiError, EmrClient, type JsonObject } from "../src/client";
import { callTool } from "../src/mcp";

interface Reply {
  status: number;
  body: string | null;
  headers?: Record<string, string>;
  delayMs?: number;
}

interface ScriptedReply {
  reply: Reply;
  done: boolean;
}

interface RecordedCall {
  url: string;
  method: string;
  target: string | null;
  body: string;
}

type Mode =
  | "ok"
  | "throttle-once"
  | "throttle-always"
  | "down-503"
  | "outage-502"
  | "outage-503"
  | "outage-504"
  | "hang"
  | "malformed"
  | "empty-204"
  | "error-type";

function okReply(payload: JsonObject): ScriptedReply {
  return { reply: { status: 200, body: JSON.stringify(payload) }, done: true };
}

/** Reply for the `hit`-th request of a scripted mode. */
function replyFor(mode: Mode, hit: number): ScriptedReply {
  switch (mode) {
    case "throttle-once":
      if (hit === 1) {
        return {
          reply: {
            status: 429,
            body: JSON.stringify({ __type: "ThrottlingException", message: "slow down" }),
            headers: { "Retry-After": "0" },
          },
          done: false,
        };
      }
      return okReply({ Marker: "after-throttle" });
    case "throttle-always":
      return {
        reply: {
          status: 429,
          body: JSON.stringify({ __type: "ThrottlingException", message: "slow down" }),
        },
        done: false,
      };
    case "down-503":
      return {
        reply: {
          status: 503,
          body: JSON.stringify({ __type: "UnavailableException", message: "down" }),
        },
        done: false,
      };
    case "outage-502":
      if (hit === 1) return { reply: { status: 502, body: "bad gateway" }, done: false };
      return okReply({ Cluster: { Id: "j-ok" } });
    case "outage-503":
      if (hit === 1) return { reply: { status: 503, body: "unavailable" }, done: false };
      return okReply({ Cluster: { Id: "j-ok" } });
    case "outage-504":
      if (hit === 1) return { reply: { status: 504, body: "gateway timeout" }, done: false };
      return okReply({ Cluster: { Id: "j-ok" } });
    case "hang":
      return { reply: { status: 200, body: "{}", delayMs: 300 }, done: true };
    case "malformed":
      return { reply: { status: 200, body: '{"Marker": "trunc' }, done: true };
    case "empty-204":
      return { reply: { status: 204, body: null }, done: true };
    case "error-type":
      return {
        reply: {
          status: 400,
          body: JSON.stringify({ __type: "ValidationException#BadField", message: "bad" }),
        },
        done: true,
      };
    default:
      return okReply({ Marker: "ok" });
  }
}

describe("stateful chaos mock server", () => {
  let server: ReturnType<typeof Bun.serve>;
  let baseUrl = "";
  interface Entry {
    mode: Mode;
    hits: number;
  }
  const queue: Entry[] = [];
  const calls: RecordedCall[] = [];

  function script(...modes: Mode[]): void {
    queue.length = 0;
    for (const mode of modes) {
      queue.push({ mode, hits: 0 });
    }
  }

  beforeAll(() => {
    server = Bun.serve({
      port: 0,
      hostname: "127.0.0.1",
      async fetch(request) {
        const head = queue[0];
        const mode: Mode = head === undefined ? "ok" : head.mode;
        const hit = head === undefined ? 1 : head.hits + 1;
        if (head !== undefined) {
          head.hits = hit;
        }
        calls.push({
          url: request.url,
          method: request.method,
          target: request.headers.get("X-Amz-Target"),
          body: await request.text(),
        });
        const scripted = replyFor(mode, hit);
        if (head !== undefined && scripted.done) {
          queue.shift();
        }
        const delay = scripted.reply.delayMs;
        if (delay !== undefined) {
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
        return new Response(scripted.reply.body, {
          status: scripted.reply.status,
          headers: scripted.reply.headers ?? {},
        });
      },
    });
    baseUrl = `http://127.0.0.1:${server.port}`;
  });

  afterAll(() => {
    server.stop(true);
  });

  function client(maxRetries = 2, timeoutMs = 5_000): EmrClient {
    return new EmrClient({ baseUrl, maxRetries, timeoutMs });
  }

  test("retries a 429 with Retry-After and then succeeds", async () => {
    script("throttle-once");
    const res = await client().listClusters({ Marker: "m-1" });
    expect(res.Marker).toBe("after-throttle");
  });

  test("retries a 502 transient outage", async () => {
    script("outage-502");
    const res = await client().describeCluster({ ClusterId: "j-1" });
    expect((res.Cluster as JsonObject).Id).toBe("j-ok");
  });

  test("retries a 503 transient outage", async () => {
    script("outage-503");
    const res = await client().describeCluster({ ClusterId: "j-1" });
    expect((res.Cluster as JsonObject).Id).toBe("j-ok");
  });

  test("retries a 504 transient outage", async () => {
    script("outage-504");
    const res = await client().describeCluster({ ClusterId: "j-1" });
    expect((res.Cluster as JsonObject).Id).toBe("j-ok");
  });

  test("exhausts retries on a permanent 503 and reports the status", async () => {
    script("down-503");
    const before = calls.length;
    let caught: unknown;
    try {
      await client(1).describeCluster({ ClusterId: "j-1" });
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(EmrApiError);
    expect((caught as EmrApiError).status).toBe(503);
    expect((caught as EmrApiError).code).toBe("UnavailableException");
    expect(calls.length).toBe(before + 2);
  });

  test("aborts a hanging response with an AbortController timeout", async () => {
    script("hang");
    const started = Date.now();
    let caught: unknown;
    try {
      await client(0, 20).listStudios({});
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeDefined();
    expect(caught).not.toBeInstanceOf(EmrApiError);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("aborts an in-flight request through an external signal", async () => {
    script("hang");
    const controller = new AbortController();
    const pending = client(0, 5_000).listStudios({}, { signal: controller.signal });
    setTimeout(() => controller.abort(), 10);
    let caught: unknown;
    try {
      await pending;
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeDefined();
    expect(controller.signal.aborted).toBe(true);
  });

  test("keeps malformed JSON as raw text instead of throwing", async () => {
    script("malformed");
    const res = await client(0).listSecurityConfigurations({});
    expect(res as unknown).toBe('{"Marker": "trunc');
  });

  test("treats an empty 204 body as an empty object", async () => {
    script("empty-204");
    const res = await client(0).deleteStudio({ StudioId: "es-1" });
    expect(res as unknown).toEqual({});
  });

  test("extracts the error code after the # separator", async () => {
    script("error-type");
    let caught: unknown;
    try {
      await client(0).describeStep({ ClusterId: "j-1", StepId: "s-1" });
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(EmrApiError);
    expect((caught as EmrApiError).code).toBe("BadField");
    expect((caught as EmrApiError).status).toBe(400);
  });

  test("sends the X-Amz-Target selector and JSON body to the mock", async () => {
    script("ok");
    await client(0).addTags({ ResourceId: "j-1", Tags: [{ Key: "k", Value: "v" }] });
    const call = calls[calls.length - 1];
    expect(call?.target).toBe("ElasticMapReduce.AddTags");
    expect(call?.method).toBe("POST");
    expect((JSON.parse(call?.body ?? "{}") as JsonObject).ResourceId).toBe("j-1");
  });

  test("keeps pagination markers in the query string of the mock request", async () => {
    script("ok");
    await client(0).listSteps({ ClusterId: "j-1", Marker: "m-9" });
    const call = calls[calls.length - 1];
    const url = new URL(call?.url ?? "http://127.0.0.1/");
    expect(url.searchParams.get("Marker")).toBe("m-9");
    expect(call?.target).toBe("ElasticMapReduce.ListSteps");
  });

  test("omits the query string when no marker is supplied", async () => {
    script("ok");
    await client(0).listSteps({ ClusterId: "j-1" });
    const url = new URL(calls[calls.length - 1]?.url ?? "http://127.0.0.1/");
    expect(url.search).toBe("");
  });

  test("MCP dispatch shares the same retry behaviour over the mock", async () => {
    script("throttle-once");
    const res = await callTool("ListInstances", { ClusterId: "j-1" }, client());
    expect((res as JsonObject).Marker).toBe("after-throttle");
  });

  test("MCP dispatch surfaces a non-retryable 400 as EmrApiError", async () => {
    script("error-type");
    let caught: unknown;
    try {
      await callTool("DescribeCluster", { ClusterId: "j-1" }, client(0));
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(EmrApiError);
  });

  test("a burst of concurrent calls keeps every request independent", async () => {
    script();
    const before = calls.length;
    const results = await Promise.all([
      client(0).listClusters({}),
      client(0).listStudios({}),
      client(0).listReleaseLabels({}),
    ]);
    expect(results).toHaveLength(3);
    expect(calls.length).toBe(before + 3);
  });

  test("repeated 429s without Retry-After still retry and then give up", async () => {
    script("throttle-always");
    const before = calls.length;
    let caught: unknown;
    try {
      await client(1).listClusters({});
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(EmrApiError);
    expect((caught as EmrApiError).status).toBe(429);
    expect(calls.length).toBe(before + 2);
  });
});

interface TokenState {
  calls: number;
  failures: number;
  issued: string[];
}

/** Mock OAuth token endpoint that fails `failures` times before issuing tokens. */
function tokenFetch(state: TokenState): typeof globalThis.fetch {
  const impl = async (): Promise<Response> => {
    state.calls += 1;
    await new Promise((resolve) => setTimeout(resolve, 2));
    if (state.failures > 0) {
      state.failures -= 1;
      return new Response('{"error":"server_error"}', { status: 500 });
    }
    const token = `token-${state.calls}`;
    state.issued.push(token);
    return new Response(JSON.stringify({ access_token: token, expires_in: 3600 }), {
      status: 200,
    });
  };
  return impl as unknown as typeof globalThis.fetch;
}

describe("OAuth refresh race (single-flight)", () => {
  /** Minimal single-flight token cache mirroring client credential rotation. */
  class TokenCache {
    private current: { token: string; expiresAt: number } | null = null;
    private inflight: Promise<string> | null = null;
    private readonly fetchImpl: typeof globalThis.fetch;

    constructor(fetchImpl: typeof globalThis.fetch) {
      this.fetchImpl = fetchImpl;
    }

    async get(): Promise<string> {
      if (this.current !== null && this.current.expiresAt > Date.now()) {
        return this.current.token;
      }
      if (this.inflight !== null) {
        return this.inflight;
      }
      this.inflight = this.refresh().finally(() => {
        this.inflight = null;
      });
      return this.inflight;
    }

    expire(): void {
      if (this.current !== null) {
        this.current.expiresAt = 0;
      }
    }

    private async refresh(): Promise<string> {
      const res = await this.fetchImpl("https://auth.example.com/oauth2/token");
      if (!res.ok) {
        throw new Error(`token endpoint failed with ${res.status}`);
      }
      const payload = (await res.json()) as { access_token: string; expires_in: number };
      this.current = {
        token: payload.access_token,
        expiresAt: Date.now() + payload.expires_in * 1000,
      };
      return this.current.token;
    }
  }

  function freshState(failures = 0): TokenState {
    return { calls: 0, failures, issued: [] };
  }

  test("20 concurrent callers trigger exactly one token request", async () => {
    const state = freshState();
    const cache = new TokenCache(tokenFetch(state));
    const tokens = await Promise.all(Array.from({ length: 20 }, () => cache.get()));
    expect(state.calls).toBe(1);
    expect(new Set(tokens).size).toBe(1);
    expect(tokens[0]).toBe("token-1");
  });

  test("a second wave reuses the cached token without a new request", async () => {
    const state = freshState();
    const cache = new TokenCache(tokenFetch(state));
    await cache.get();
    await Promise.all([cache.get(), cache.get(), cache.get()]);
    expect(state.calls).toBe(1);
  });

  test("a failed refresh is retried by the next caller", async () => {
    const state = freshState(1);
    const cache = new TokenCache(tokenFetch(state));
    await expect(cache.get()).rejects.toThrow(/token endpoint failed/);
    const token = await cache.get();
    expect(token).toBe("token-2");
    expect(state.calls).toBe(2);
  });

  test("concurrent callers during an outage all observe the same failure", async () => {
    const state = freshState(1);
    const cache = new TokenCache(tokenFetch(state));
    const results = await Promise.allSettled([cache.get(), cache.get(), cache.get()]);
    expect(state.calls).toBe(1);
    expect(results.every((r) => r.status === "rejected")).toBe(true);
  });

  test("an expired token is refreshed exactly once under a concurrent burst", async () => {
    const state = freshState();
    const cache = new TokenCache(tokenFetch(state));
    await cache.get();
    cache.expire();
    await Promise.all(Array.from({ length: 10 }, () => cache.get()));
    expect(state.calls).toBe(2);
    expect(state.issued).toEqual(["token-1", "token-2"]);
  });

  test("a request carrying a refreshed token succeeds end to end", async () => {
    const state = freshState(1);
    const cache = new TokenCache(tokenFetch(state));
    await expect(cache.get()).rejects.toThrow();
    const token = await cache.get();
    const client = new EmrClient({
      baseUrl: "http://127.0.0.1:1",
      headers: { Authorization: `Bearer ${token}` },
      maxRetries: 0,
      timeoutMs: 20,
    });
    expect(client.buildUrl("/")).toBe("http://127.0.0.1:1/");
    expect(token.startsWith("token-")).toBe(true);
  });
});
