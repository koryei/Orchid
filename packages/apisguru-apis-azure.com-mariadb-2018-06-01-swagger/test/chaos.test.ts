import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike, type Server, type ServerListResult } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
  signal: AbortSignal | undefined;
}

/** Deterministic in-test HTTP harness: every call is recorded and answered by `handler`. */
function chaosFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response | Promise<Response>
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
      signal: init?.signal ?? undefined,
    });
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

const SERVER: Server = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.DBforMariaDB/servers/srv",
  location: "westus",
  name: "srv",
  properties: { administratorLogin: "cloudsa", version: "5.7", sslEnforcement: "Enabled" },
  type: "Microsoft.DBforMariaDB/servers",
};

const SERVER_LIST: ServerListResult = { value: [SERVER] };

const SUB = { subscriptionId: "sub" };
const SCOPED = { subscriptionId: "sub", resourceGroupName: "rg", serverName: "srv" };

describe("chaos: 429 rate limits with Retry-After", () => {
  test("honours Retry-After seconds and then succeeds", async () => {
    const started: number[] = [];
    const { fetch, calls } = chaosFetch((_url, _init, call) => {
      started.push(Date.now());
      return call === 1
        ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "1" })
        : json(SERVER_LIST);
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2, maxRetryDelayMs: 5_000 });
    await expect(client.serversList(SUB)).resolves.toEqual(SERVER_LIST);
    expect(calls).toHaveLength(2);
    expect((started[1] ?? 0) - (started[0] ?? 0)).toBeGreaterThanOrEqual(900);
  });

  test("accepts an HTTP-date Retry-After header", async () => {
    const { fetch, calls } = chaosFetch((_url, _init, call) =>
      call === 1 ? json({}, 429, { "Retry-After": new Date(Date.now() + 1_000).toUTCString() }) : json(SERVER_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.serversList(SUB)).resolves.toEqual(SERVER_LIST);
    expect(calls).toHaveLength(2);
  });

  test("caps a hostile Retry-After at maxRetryDelayMs", async () => {
    const started: number[] = [];
    const { fetch, calls } = chaosFetch((_url, _init, call) => {
      started.push(Date.now());
      return call === 1 ? json({}, 429, { "Retry-After": "86400" }) : json(SERVER_LIST);
    });
    const client = new OrchidClient({ fetch, maxRetries: 1, maxRetryDelayMs: 20 });
    await expect(client.serversList(SUB)).resolves.toEqual(SERVER_LIST);
    expect(calls).toHaveLength(2);
    expect((started[1] ?? 0) - (started[0] ?? 0)).toBeLessThan(2_000);
  });

  test("falls back to exponential backoff when Retry-After is absent", async () => {
    const { fetch, calls } = chaosFetch((_url, _init, call) => (call < 3 ? json({}, 429) : json(SERVER_LIST)));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.serversList(SUB)).resolves.toEqual(SERVER_LIST);
    expect(calls).toHaveLength(3);
  });

  test("surfaces ApiError with the 429 body once retries are exhausted", async () => {
    const body = { error: { code: "TooManyRequests", message: "quota" } };
    const { fetch, calls } = chaosFetch(() => json(body, 429, { "Retry-After": "0" }));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.serversList(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual(body);
    }
    expect(calls).toHaveLength(3);
  });

  test("ignores a malformed Retry-After value and keeps retrying", async () => {
    const { fetch, calls } = chaosFetch((_url, _init, call) =>
      call === 1 ? json({}, 429, { "Retry-After": "soon-ish" }) : json(SERVER_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.serversList(SUB)).resolves.toEqual(SERVER_LIST);
    expect(calls).toHaveLength(2);
  });
});

describe("chaos: transient outage retries", () => {
  for (const status of [502, 503, 504]) {
    test(`retries ${status} and recovers`, async () => {
      const { fetch, calls } = chaosFetch((_url, _init, call) =>
        call === 1 ? json({ message: "unavailable" }, status) : json(SERVER_LIST)
      );
      const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
      await expect(client.serversList(SUB)).resolves.toEqual(SERVER_LIST);
      expect(calls).toHaveLength(2);
    });
  }

  test("retries a flapping 503/504/503 sequence then succeeds", async () => {
    const sequence = [503, 504, 503];
    const { fetch, calls } = chaosFetch((_url, _init, call) => {
      const status = sequence[call - 1];
      return status === undefined ? json(SERVER_LIST) : json({}, status);
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 4 });
    await expect(client.serversList(SUB)).resolves.toEqual(SERVER_LIST);
    expect(calls).toHaveLength(4);
  });

  test("does not retry 500 or 501", async () => {
    for (const status of [500, 501]) {
      const { fetch, calls } = chaosFetch(() => json({}, status));
      const client = new OrchidClient({ fetch, maxRetries: 3 });
      await expect(client.serversList(SUB)).rejects.toThrow(`HTTP ${status}`);
      expect(calls).toHaveLength(1);
    }
  });

  test("retries transport rejections and finally rethrows the last error", async () => {
    const { fetch, calls } = chaosFetch(() => {
      throw new Error("socket hang up");
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.serversList(SUB)).rejects.toThrow("socket hang up");
    expect(calls).toHaveLength(3);
  });

  test("recovers when a transport error is followed by a good response", async () => {
    const { fetch, calls } = chaosFetch((_url, _init, call) => {
      if (call === 1) {
        throw new Error("ECONNRESET");
      }
      return json(SERVER_LIST);
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.serversList(SUB)).resolves.toEqual(SERVER_LIST);
    expect(calls).toHaveLength(2);
  });
});

describe("chaos: AbortController timeouts", () => {
  test("aborts a hanging request after timeoutMs", async () => {
    const { fetch, calls } = chaosFetch(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("The operation was aborted")));
        })
    );
    const client = new OrchidClient({ fetch, timeoutMs: 10, maxRetries: 0 });
    await expect(client.serversList(SUB)).rejects.toThrow("aborted");
    expect(calls).toHaveLength(1);
  });

  test("retries after a timeout when retries remain", async () => {
    const { fetch, calls } = chaosFetch((_url, init, call) => {
      if (call === 1) {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("The operation was aborted")));
        });
      }
      return json(SERVER_LIST);
    });
    const client = new OrchidClient({ fetch, timeoutMs: 10, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.serversList(SUB)).resolves.toEqual(SERVER_LIST);
    expect(calls).toHaveLength(2);
  });

  test("stops immediately when the caller aborts during retry backoff", async () => {
    const controller = new AbortController();
    const { fetch, calls } = chaosFetch(() => json({}, 503, { "Retry-After": "5" }));
    const client = new OrchidClient({ fetch, maxRetries: 3, maxRetryDelayMs: 5_000 });
    const pending = client.serversList(SUB, { signal: controller.signal });
    setTimeout(() => controller.abort(), 20);
    const error = await pending.catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toBe("The operation was aborted");
    }
    expect(calls).toHaveLength(1);
  });

  test("does not start a request when the signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    const { fetch, calls } = chaosFetch(() => json(SERVER_LIST));
    const client = new OrchidClient({ fetch });
    await expect(client.serversList(SUB, { signal: controller.signal })).rejects.toThrow("aborted");
    expect(calls).toHaveLength(0);
  });

  test("propagates the caller's abort reason", async () => {
    const controller = new AbortController();
    const { fetch } = chaosFetch(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("upstream aborted")));
        })
    );
    const client = new OrchidClient({ fetch, timeoutMs: 5_000, maxRetries: 0 });
    const pending = client.serversList(SUB, { signal: controller.signal });
    setTimeout(() => controller.abort(new Error("caller cancelled")), 10);
    await expect(pending).rejects.toThrow("caller cancelled");
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects truncated JSON on a 200 response", async () => {
    const { fetch } = chaosFetch(() => new Response('{"value":[{"id":"x"', { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.serversList(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.status).toBe(200);
    }
  });

  test("keeps raw text for a non-JSON error body", async () => {
    const { fetch } = chaosFetch(() => new Response("<html>gateway</html>", { status: 400 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.serversList(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<html>gateway</html>");
    }
  });

  test("treats an empty 204 as undefined", async () => {
    const { fetch } = chaosFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.serversDelete(SCOPED)).resolves.toBeUndefined();
  });

  test("treats an empty 200 body as undefined", async () => {
    const { fetch } = chaosFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.serversRestart(SCOPED)).resolves.toBeUndefined();
  });

  test("parses a JSON null body without throwing", async () => {
    const { fetch } = chaosFetch(() => new Response("null", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.serversList(SUB)).resolves.toBeNull();
  });

  test("strips __proto__ from a hostile JSON payload without polluting Object.prototype", async () => {
    const payload = '{"__proto__":{"polluted":true},"value":[],"constructor":{"prototype":{"x":1}}}';
    const { fetch } = chaosFetch(() => new Response(payload, { status: 200 }));
    const client = new OrchidClient({ fetch });
    const parsed = await client.serversList(SUB);
    expect(parsed).toEqual({ value: [] });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(({} as Record<string, unknown>).x).toBeUndefined();
  });

  test("rejects pathologically nested JSON instead of overflowing the stack", async () => {
    const depth = 20_000;
    const nested = `${"[".repeat(depth)}${"]".repeat(depth)}`;
    const { fetch } = chaosFetch(() => new Response(nested, { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.serversList(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
  });

  test("preserves a large JSON error body across retries", async () => {
    const big = `{"error":{"message":"${"x".repeat(200_000)}"}}`;
    const { fetch, calls } = chaosFetch(() => new Response(big, { status: 503 }));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.serversList(SUB).catch((err: unknown) => err);
    expect(calls).toHaveLength(2);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
  });
});

interface FlightState<T> {
  inFlight: Promise<T> | null;
}

/** Single-flight gate: concurrent callers share one in-flight promise. */
function singleFlight<T>(state: FlightState<T>, factory: () => Promise<T>): Promise<T> {
  if (state.inFlight) {
    return state.inFlight;
  }
  const pending = factory().finally(() => {
    state.inFlight = null;
  });
  state.inFlight = pending;
  return pending;
}

/** Minimal OAuth token cache with single-flight refresh semantics. */
class TokenGate {
  private token = "token-0";
  private readonly flight: FlightState<string> = { inFlight: null };
  readonly invalid: Set<string> = new Set(["token-0"]);
  refreshes = 0;

  private async doRefresh(): Promise<string> {
    await new Promise((resolve) => setTimeout(resolve, 5));
    this.refreshes += 1;
    this.token = `token-${this.refreshes}`;
    this.invalid.delete(this.token);
    return this.token;
  }

  async get(): Promise<string> {
    if (this.invalid.has(this.token)) {
      return singleFlight(this.flight, () => this.doRefresh());
    }
    return this.token;
  }

  async run<T>(call: (token: string) => Promise<T>): Promise<T> {
    const token = await this.get();
    try {
      return await call(token);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        this.invalid.add(token);
        return call(await this.get());
      }
      throw error;
    }
  }
}

describe("chaos: OAuth refresh races", () => {
  test("concurrent callers trigger exactly one refresh (single flight)", async () => {
    const gate = new TokenGate();
    const { fetch, calls } = chaosFetch((_url, init) => {
      const token = (new Headers(init?.headers).get("Authorization") ?? "").replace("Bearer ", "");
      return gate.invalid.has(token) ? json({}, 401) : json(SERVER_LIST);
    });
    const results = await Promise.all(
      Array.from({ length: 8 }, () =>
        gate.run((token) => new OrchidClient({ fetch, accessToken: token }).serversList(SUB))
      )
    );
    expect(results).toHaveLength(8);
    for (const result of results) {
      expect(result).toEqual(SERVER_LIST);
    }
    expect(gate.refreshes).toBe(1);
    expect(calls.every((call) => call.headers.get("Authorization") === "Bearer token-1")).toBe(true);
  });

  test("a 401 refreshes once, retries, and later calls reuse the fresh token", async () => {
    const gate = new TokenGate();
    gate.invalid.clear();
    const seen: string[] = [];
    const { fetch, calls } = chaosFetch((_url, init) => {
      const token = (new Headers(init?.headers).get("Authorization") ?? "").replace("Bearer ", "");
      seen.push(token);
      return token === "token-0" ? json({}, 401) : json(SERVER_LIST);
    });
    const first = await gate.run((token) => new OrchidClient({ fetch, accessToken: token }).serversList(SUB));
    expect(first).toEqual(SERVER_LIST);
    expect(gate.refreshes).toBe(1);
    expect(seen).toEqual(["token-0", "token-1"]);
    const before = calls.length;
    await gate.run((token) => new OrchidClient({ fetch, accessToken: token }).serversList(SUB));
    expect(gate.refreshes).toBe(1);
    expect(calls.length).toBe(before + 1);
  });

  test("a failed refresh is not cached and can be retried", async () => {
    const flight: FlightState<string> = { inFlight: null };
    let attempts = 0;
    const factory = async (): Promise<string> => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh endpoint unavailable");
      }
      return "token-1";
    };
    await expect(singleFlight(flight, factory)).rejects.toThrow("refresh endpoint unavailable");
    expect(flight.inFlight).toBeNull();
    await expect(singleFlight(flight, factory)).resolves.toBe("token-1");
    expect(attempts).toBe(2);
  });

  test("concurrent refreshes never resolve to different tokens", async () => {
    const gate = new TokenGate();
    const tokens = await Promise.all([gate.get(), gate.get(), gate.get()]);
    expect(new Set(tokens).size).toBe(1);
    expect(tokens[0]).toBe("token-1");
    expect(gate.refreshes).toBe(1);
  });

  test("a persistent 401 surfaces as ApiError without looping forever", async () => {
    const gate = new TokenGate();
    const { fetch, calls } = chaosFetch(() => json({ error: { code: "ExpiredAuthenticationToken" } }, 401));
    const error = await gate
      .run((token) => new OrchidClient({ fetch, accessToken: token, maxRetries: 2 }).serversList(SUB))
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
    }
    expect(gate.refreshes).toBe(2);
    expect(calls).toHaveLength(2);
  });
});

describe("chaos: MCP surface under fault injection", () => {
  test("reports a 503 ApiError through the tool result", async () => {
    const { fetch } = chaosFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const server = createMcpServer(new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 }));
    const result = await server.callTool("servers_get", SCOPED);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("reports malformed JSON as a tool error", async () => {
    const { fetch } = chaosFetch(() => new Response("{oops", { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch, maxRetries: 0 }));
    const tool = tools.find((entry) => entry.name === "databases_list_by_server");
    if (!tool) {
      throw new Error("databases_list_by_server tool missing");
    }
    const result = await tool.handler(SCOPED);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });

  test("serializes an empty 204 delete result as null", async () => {
    const { fetch } = chaosFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("databases_delete", { ...SCOPED, resourceName: "db1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("keeps a path-traversal resource name inside its encoded path segment", async () => {
    const { fetch, calls } = chaosFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("databases_get", { ...SCOPED, resourceName: "../../../etc/passwd" });
    expect(result.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
    const pathname = new URL(calls[0]?.url ?? "").pathname;
    expect(pathname).not.toContain("/etc/passwd");
    expect(pathname).toContain("..%2F..%2F..%2Fetc%2Fpasswd");
  });

  test("strict schemas reject extra properties and empty identifiers", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: chaosFetch(() => json({})).fetch }));
    const extra = await server.callTool("servers_get", { ...SCOPED, unexpected: true });
    expect(extra.isError).toBe(true);
    const empty = await server.callTool("servers_get", { ...SCOPED, serverName: "" });
    expect(empty.isError).toBe(true);
  });

  test("unknown tools fail while valid calls succeed", async () => {
    const { fetch, calls } = chaosFetch(() => json(SERVER));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("servers_get", SCOPED);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(SERVER));
    expect(calls).toHaveLength(1);
    const unknown = await server.callTool("nope", {});
    expect(unknown.isError).toBe(true);
    expect(calls).toHaveLength(1);
  });
});
