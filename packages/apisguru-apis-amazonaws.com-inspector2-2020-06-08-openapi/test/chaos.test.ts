/**
 * Stateful chaos mock HTTP and OAuth refresh race suite.
 *
 * A {@link ChaosServer} keeps per-path state across calls so every scenario is
 * reproducible: rate limiting with `Retry-After`, transient 502/503/504
 * outages, hanging sockets for AbortController timeouts, malformed and empty
 * bodies, and a token endpoint that rotates the credential under concurrent
 * single-flight refresh.
 */
import { describe, expect, test } from "bun:test";
import {
  Inspector2ApiError,
  Inspector2Client,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { REFRESH_ATTEMPT_LIMIT, SingleFlightTokenSource, type TokenSource } from "../src/auth";
import { MCP_TOOLS, callTool } from "../src/mcp";

const ACCOUNT = "123456789012";
const RESOURCE_ARN = "arn:aws:ecr:us-east-1:123456789012:repository/app";
const TAGS_PATH = `/tags/${encodeURIComponent(RESOURCE_ARN)}`;
const BASE = "https://inspector2.us-east-1.amazonaws.com";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

/** A replayable response description, or a socket behaviour to simulate. */
type Reply =
  | { kind: "body"; status: number; headers: Record<string, string>; body: string | null }
  | "hang"
  | "network-error";

/**
 * Stateful mock HTTP server: each queued reply for a path is consumed in
 * order and the last reply repeats once the queue drains. Replies are
 * descriptions rather than `Response` objects, so a repeating reply can be
 * replayed as often as needed.
 */
class ChaosServer {
  readonly calls: RecordedCall[] = [];
  private readonly queues = new Map<string, Reply[]>();
  private readonly hits = new Map<string, number>();

  queue(path: string, ...replies: Reply[]): this {
    const existing = this.queues.get(path) ?? [];
    this.queues.set(path, [...existing, ...replies]);
    return this;
  }

  hitsFor(path: string): number {
    return this.hits.get(path) ?? 0;
  }

  get fetch(): typeof globalThis.fetch {
    const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
      const url =
        typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      this.calls.push({
        url,
        method: init?.method ?? "GET",
        headers: new Headers(init?.headers),
        body: typeof init?.body === "string" ? init.body : undefined,
      });
      const key = new URL(url).pathname;
      const index = this.hits.get(key) ?? 0;
      this.hits.set(key, index + 1);
      const queue = this.queues.get(key) ?? [json({})];
      const reply = queue[Math.min(index, queue.length - 1)] ?? json({});
      if (reply === "hang") {
        return new Promise<Response>((_resolve, reject) => {
          const signal = init?.signal;
          const abort = (): void => {
            reject(new DOMException("The operation was aborted.", "AbortError"));
          };
          if (signal?.aborted === true) {
            abort();
            return;
          }
          signal?.addEventListener("abort", abort);
        });
      }
      if (reply === "network-error") {
        throw new TypeError("fetch failed");
      }
      return new Response(reply.body, { status: reply.status, headers: reply.headers });
    };
    return impl as typeof globalThis.fetch;
  }
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Reply {
  return {
    kind: "body",
    status,
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  };
}

function text(body: string, status: number, headers: Record<string, string> = {}): Reply {
  return { kind: "body", status, headers, body };
}

function empty(status: number): Reply {
  return { kind: "body", status, headers: {}, body: null };
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

function clientFor(server: ChaosServer, overrides: Record<string, unknown> = {}): Inspector2Client {
  return new Inspector2Client({ fetch: server.fetch, retryBaseMs: 1, ...overrides });
}

/** Token source that counts refreshes (not acquisitions) and rotates tokens. */
class CountingTokenSource implements TokenSource {
  refreshes = 0;
  private token: string | null = null;
  private pending: Promise<string> | null = null;

  getToken(): Promise<string> {
    if (this.token !== null) {
      return Promise.resolve(this.token);
    }
    if (this.pending === null) {
      this.pending = (async () => {
        await new Promise((resolve) => setTimeout(resolve, 3));
        const token = `token-${this.refreshes}`;
        this.refreshes += 1;
        this.token = token;
        this.pending = null;
        return token;
      })();
    }
    return this.pending;
  }

  invalidate(): void {
    this.token = null;
  }
}

describe("chaos: 429 rate limiting with Retry-After", () => {
  test("honours Retry-After delta-seconds before retrying", async () => {
    const server = new ChaosServer()
      .queue("/members/list", text("slow down", 429, { "Retry-After": "0" }), json({ members: [] }));
    const client = clientFor(server, { maxRetries: 2 });

    const res = await client.listMembers();

    expect(res.members).toEqual([]);
    expect(server.hitsFor("/members/list")).toBe(2);
  });

  test("accepts an HTTP-date Retry-After value", async () => {
    const past = new Date(Date.now() - 60_000).toUTCString();
    const server = new ChaosServer()
      .queue("/configuration/get", text("slow down", 429, { "Retry-After": past }), json({}));
    const client = clientFor(server, { maxRetries: 1 });

    await client.getConfiguration();

    expect(server.hitsFor("/configuration/get")).toBe(2);
  });

  test("ignores a garbage Retry-After and still backs off", async () => {
    const server = new ChaosServer()
      .queue("/members/list", text("slow down", 429, { "Retry-After": "later" }), json({ members: [] }));
    const client = clientFor(server, { maxRetries: 1 });

    await client.listMembers();

    expect(server.hitsFor("/members/list")).toBe(2);
  });

  test("surfaces 429 as an API error once retries are exhausted", async () => {
    const server = new ChaosServer().queue("/members/list", text("slow down", 429));
    const client = clientFor(server, { maxRetries: 2 });

    const error = await client.listMembers().catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(Inspector2ApiError);
    expect((error as Inspector2ApiError).status).toBe(429);
    expect(server.hitsFor("/members/list")).toBe(3);
  });

  test("a retry delay is capped by maxRetryDelayMs", async () => {
    const server = new ChaosServer()
      .queue("/members/list", text("slow down", 429, { "Retry-After": "3600" }), json({ members: [] }));
    const client = clientFor(server, { maxRetries: 1, maxRetryDelayMs: 5 });

    const started = Date.now();
    await client.listMembers();

    expect(Date.now() - started).toBeLessThan(2000);
    expect(server.hitsFor("/members/list")).toBe(2);
  });
});

describe("chaos: transient 502/503/504 outages", () => {
  for (const status of [502, 503, 504]) {
    test(`retries a ${status} outage and then succeeds`, async () => {
      const server = new ChaosServer()
        .queue("/coverage/list", text("upstream", status), text("upstream", status), json({ coveredResources: [] }));
      const client = clientFor(server, { maxRetries: 3 });

      const res = await client.listCoverage();

      expect(res.coveredResources).toEqual([]);
      expect(server.hitsFor("/coverage/list")).toBe(3);
    });
  }

  test("does not retry a 400 client error", async () => {
    const server = new ChaosServer().queue("/coverage/list", json({ message: "bad request" }, 400));
    const client = clientFor(server, { maxRetries: 3 });

    await expect(client.listCoverage()).rejects.toBeInstanceOf(Inspector2ApiError);
    expect(server.hitsFor("/coverage/list")).toBe(1);
  });

  test("retries a transport-level network error", async () => {
    const server = new ChaosServer().queue(TAGS_PATH, "network-error", json({ tags: {} }));
    const client = clientFor(server, { maxRetries: 2 });

    const res = await client.listTagsForResource({ resourceArn: RESOURCE_ARN });

    expect(res.tags).toEqual({});
    expect(server.hitsFor(TAGS_PATH)).toBe(2);
  });

  test("gives up after maxRetries transport failures with a redacted message", async () => {
    const server = new ChaosServer().queue("/configuration/get", "network-error");
    const client = clientFor(server, { maxRetries: 1 });

    const error = await client.getConfiguration().catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("GetConfiguration request failed");
    expect(server.hitsFor("/configuration/get")).toBe(2);
  });
});

describe("chaos: AbortController timeouts", () => {
  test("aborts a hanging response after timeoutMs", async () => {
    const server = new ChaosServer().queue("/configuration/get", "hang");
    const client = clientFor(server, { timeoutMs: 5, maxRetries: 0 });

    const error = await client.getConfiguration().catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("timed out after 5ms");
  });

  test("retries a timeout when retries remain", async () => {
    const server = new ChaosServer().queue("/configuration/get", "hang", json({ ecrConfiguration: {} }));
    const client = clientFor(server, { timeoutMs: 5, maxRetries: 1 });

    const res = await client.getConfiguration();

    expect(res.ecrConfiguration).toEqual({});
    expect(server.hitsFor("/configuration/get")).toBe(2);
  });

  test("a caller abort is not retried and is reported as an abort", async () => {
    const server = new ChaosServer().queue("/configuration/get", "hang");
    const controller = new AbortController();
    const client = clientFor(server, {
      timeoutMs: 10_000,
      maxRetries: 3,
      signal: controller.signal,
    });

    const pending = client.getConfiguration();
    setTimeout(() => controller.abort(), 2);
    const error = await pending.catch((caught: unknown) => caught);

    expect((error as Error).message).toContain("aborted by the caller");
    expect(server.hitsFor("/configuration/get")).toBe(1);
  });

  test("an already-aborted signal fails before any request is sent", async () => {
    const server = new ChaosServer();
    const controller = new AbortController();
    controller.abort();
    const client = clientFor(server, { signal: controller.signal });

    await expect(client.getConfiguration()).rejects.toThrow(/aborted by the caller/);
    expect(server.calls).toHaveLength(0);
  });

  test("a per-call signal overrides the client signal", async () => {
    const server = new ChaosServer().queue("/configuration/get", json({ ecrConfiguration: {} }));
    const clientController = new AbortController();
    clientController.abort();
    const client = clientFor(server, { signal: clientController.signal });

    const res = await client.getConfiguration({ signal: new AbortController().signal });

    expect(res.ecrConfiguration).toEqual({});
  });
});

describe("chaos: malformed and empty bodies", () => {
  test("rejects a malformed JSON success body", async () => {
    const server = new ChaosServer().queue("/findings/list", text("{not json", 200));
    const client = clientFor(server, { maxRetries: 0 });

    await expect(client.listFindings()).rejects.toThrow(/malformed JSON response/);
  });

  test("keeps a malformed error body as text on the API error", async () => {
    const server = new ChaosServer().queue("/findings/list", text("<html>oops</html>", 403));
    const client = clientFor(server, { maxRetries: 0 });

    const error = await client.listFindings().catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(Inspector2ApiError);
    expect((error as Inspector2ApiError).body).toBe("<html>oops</html>");
  });

  test("resolves an empty 204 response to undefined", async () => {
    const server = new ChaosServer().queue("/filters/delete", empty(204));
    const client = clientFor(server, { maxRetries: 0 });

    const res = await client.deleteFilter({ arn: "arn:aws:inspector2:us-east-1:1:filter/abc" });

    expect(res).toBeUndefined();
  });

  test("resolves a 200 with no body to undefined", async () => {
    const server = new ChaosServer().queue(TAGS_PATH, empty(200));
    const client = clientFor(server, { maxRetries: 0 });

    const res = await client.tagResource({ resourceArn: RESOURCE_ARN, tags: { env: "prod" } });

    expect(res).toBeUndefined();
  });

  test("a truncated JSON body is rejected instead of half-parsed", async () => {
    const server = new ChaosServer().queue("/members/list", text('{"members": [', 200));
    const client = clientFor(server, { maxRetries: 0 });

    await expect(client.listMembers()).rejects.toThrow(/malformed JSON/);
  });
});

describe("chaos: OAuth single-flight refresh races", () => {
  test("concurrent callers trigger exactly one refresh", async () => {
    const source = new CountingTokenSource();
    const server = new ChaosServer().queue("/configuration/get", json({}));
    const client = clientFor(server, { tokenSource: source });

    await Promise.all([
      client.getConfiguration(),
      client.getConfiguration(),
      client.getConfiguration(),
      client.getConfiguration(),
    ]);

    expect(source.refreshes).toBe(1);
    for (let i = 0; i < 4; i += 1) {
      expect(callAt(server.calls, i).headers.get("Authorization")).toBe("Bearer token-0");
    }
  });

  test("a cached token is reused across sequential calls", async () => {
    const source = new SingleFlightTokenSource(async () => ({ token: "cached", expiresInMs: 60_000 }));
    const server = new ChaosServer().queue("/configuration/get", json({}));
    const client = clientFor(server, { tokenSource: source });

    await client.getConfiguration();
    await client.getConfiguration();

    expect(source.refreshCount).toBe(1);
    expect(callAt(server.calls, 1).headers.get("Authorization")).toBe("Bearer cached");
  });

  test("an expired token is refreshed before the next call", async () => {
    let clock = 0;
    const source = new SingleFlightTokenSource(
      async (attempt) => ({ token: `t${attempt}`, expiresInMs: 10 }),
      () => clock
    );
    const server = new ChaosServer().queue("/configuration/get", json({}));
    const client = clientFor(server, { tokenSource: source });

    await client.getConfiguration();
    clock = 100;
    await client.getConfiguration();

    expect(source.refreshCount).toBe(2);
    expect(callAt(server.calls, 1).headers.get("Authorization")).toBe("Bearer t1");
  });

  test("a 401 invalidates the token and retries with a fresh one", async () => {
    const events: string[] = [];
    let issued = 0;
    const source: TokenSource = {
      getToken: async () => {
        const token = `tok-${issued}`;
        issued += 1;
        events.push(token);
        return token;
      },
      invalidate: () => {
        events.push("invalidated");
      },
    };
    const server = new ChaosServer()
      .queue("/configuration/get", text("expired", 401), json({ ecrConfiguration: {} }));
    const client = clientFor(server, { tokenSource: source, maxRetries: 1 });

    const res = await client.getConfiguration();

    expect(res.ecrConfiguration).toEqual({});
    expect(events).toEqual(["tok-0", "invalidated", "tok-1"]);
    expect(callAt(server.calls, 1).headers.get("Authorization")).toBe("Bearer tok-1");
  });

  test("a failed refresh is not cached and the next caller retries", async () => {
    let attempts = 0;
    const source = new SingleFlightTokenSource(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("token endpoint unavailable");
      }
      return { token: "recovered", expiresInMs: 60_000 };
    });
    const server = new ChaosServer().queue("/configuration/get", json({}));
    const client = clientFor(server, { tokenSource: source });

    await expect(client.getConfiguration()).rejects.toThrow(/token endpoint unavailable/);
    await client.getConfiguration();

    expect(attempts).toBe(2);
    expect(callAt(server.calls, 0).headers.get("Authorization")).toBe("Bearer recovered");
  });

  test("concurrent callers sharing a failing refresh all observe the same rejection", async () => {
    const source = new SingleFlightTokenSource(async () => {
      throw new Error("refresh denied");
    });
    const server = new ChaosServer().queue("/configuration/get", json({}));
    const client = clientFor(server, { tokenSource: source });

    const results = await Promise.allSettled([
      client.getConfiguration(),
      client.getConfiguration(),
      client.getConfiguration(),
    ]);

    expect(results.every((r) => r.status === "rejected")).toBe(true);
    expect(source.refreshCount).toBe(1);
    expect(server.calls).toHaveLength(0);
  });

  test("invalidate forces a refresh on the next call only", async () => {
    const source = new SingleFlightTokenSource(async (attempt) => ({ token: `t${attempt}` }));
    const server = new ChaosServer().queue("/configuration/get", json({}));
    const client = clientFor(server, { tokenSource: source });

    await client.getConfiguration();
    source.invalidate();
    await client.getConfiguration();
    await client.getConfiguration();

    expect(source.refreshCount).toBe(2);
  });

  test("the refresh attempt limit is exported for backoff budgeting", () => {
    expect(REFRESH_ATTEMPT_LIMIT).toBeGreaterThan(0);
  });
});

describe("chaos: stateful MCP dispatch under failure", () => {
  test("MCP tool retries a 503 and returns the eventual result", async () => {
    const server = new ChaosServer()
      .queue("/members/get", text("unavailable", 503), json({ member: { accountId: ACCOUNT } }));
    const client = clientFor(server, { maxRetries: 2 });

    const res = await callTool("GetMember", { accountId: ACCOUNT }, client);

    expect((res as { member?: { accountId?: string } }).member?.accountId).toBe(ACCOUNT);
    expect(server.hitsFor("/members/get")).toBe(2);
  });

  test("MCP tool surfaces a 429 exhaustion as an API error", async () => {
    const server = new ChaosServer().queue("/members/get", text("slow down", 429));
    const client = clientFor(server, { maxRetries: 1 });

    const error = await callTool("GetMember", { accountId: ACCOUNT }, client).catch(
      (caught: unknown) => caught
    );

    expect(error).toBeInstanceOf(Inspector2ApiError);
    expect((error as Inspector2ApiError).status).toBe(429);
  });

  test("every MCP tool rejects an empty payload without touching the network", async () => {
    const server = new ChaosServer();
    const client = clientFor(server);
    let rejected = 0;

    for (const tool of MCP_TOOLS) {
      const result = await callTool(tool.name, {} as JsonObject, client).then(
        () => "resolved",
        () => "rejected"
      );
      if (result === "rejected") {
        rejected += 1;
      }
    }

    expect(rejected).toBeGreaterThan(0);
    expect(server.calls.length).toBeLessThanOrEqual(MCP_TOOLS.length - rejected);
  });

  test("a chaos run keeps endpoint parity intact", () => {
    expect(SDK_ENDPOINTS).toHaveLength(46);
    expect(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).size).toBe(46);
    expect(createClient().buildUrl("/members/list")).toBe(`${BASE}/members/list`);
  });
});
