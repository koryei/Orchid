import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  createMcpServer,
  type FetchLike,
  type NetworkWatcherListResult,
  type PacketCaptureResult,
} from "../src/index";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response | Promise<Response>
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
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

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const PARAMS = { subscriptionId: "sub", resourceGroupName: "rg1", networkWatcherName: "nw1" };
const CAPTURE_PARAMS = { ...PARAMS, packetCaptureName: "pc1" };
const WATCHER_LIST: NetworkWatcherListResult = { value: [] };

/** Stateful mock endpoint: serves one scripted response per call. */
class StatefulServer {
  private readonly script: readonly (() => Response)[];
  readonly hits: string[] = [];

  constructor(script: readonly (() => Response)[]) {
    this.script = script;
  }

  readonly fetch: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    this.hits.push(`${init?.method ?? "GET"} ${url.pathname}`);
    const next = this.script[Math.min(this.hits.length - 1, this.script.length - 1)];
    if (!next) {
      throw new Error("stateful server exhausted");
    }
    return next();
  };
}

describe("chaos: 429 rate limiting", () => {
  test("honours Retry-After before retrying and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0.02" }) : json(WATCHER_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1000, maxRetries: 2 });
    const started = performance.now();
    const result = await client.networkWatchersList({ subscriptionId: "sub", resourceGroupName: "rg1" });
    const elapsed = performance.now() - started;
    expect(result).toEqual(WATCHER_LIST);
    expect(calls).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(15);
    expect(elapsed).toBeLessThan(500);
  });

  test("surfaces ApiError with the parsed body once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.networkWatchersListAll({ subscriptionId: "sub" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "TooManyRequests" });
    }
    expect(calls).toHaveLength(3);
  });

  test("falls back to base backoff when Retry-After is absent", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({}, 429) : json(WATCHER_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 30, maxRetries: 1 });
    const started = performance.now();
    const result = await client.networkWatchersListAll({ subscriptionId: "sub" });
    const elapsed = performance.now() - started;
    expect(result).toEqual(WATCHER_LIST);
    expect(calls).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(20);
  });

  test("ignores a non-numeric Retry-After header", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({}, 429, { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" }) : json(WATCHER_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const result = await client.networkWatchersListAll({ subscriptionId: "sub" });
    expect(result).toEqual(WATCHER_LIST);
    expect(calls).toHaveLength(2);
  });
});

describe("chaos: transient 5xx outages", () => {
  test("retries 502 and succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "BadGateway" }, 502) : json(WATCHER_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    expect(await client.networkWatchersListAll({ subscriptionId: "sub" })).toEqual(WATCHER_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 twice and succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call <= 2 ? json({ code: "ServiceUnavailable" }, 503) : json(WATCHER_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    expect(await client.networkWatchersListAll({ subscriptionId: "sub" })).toEqual(WATCHER_LIST);
    expect(calls).toHaveLength(3);
  });

  test("retries 504 and succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "GatewayTimeout" }, 504) : json(WATCHER_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    expect(await client.networkWatchersListAll({ subscriptionId: "sub" })).toEqual(WATCHER_LIST);
    expect(calls).toHaveLength(2);
  });

  test("does not retry a 500 internal error", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "InternalServerError" }, 500));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    const error = await client.networkWatchersListAll({ subscriptionId: "sub" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("retries a network failure and then succeeds", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      if (calls === 1) {
        throw new Error("ECONNRESET");
      }
      return json(WATCHER_LIST);
    };
    const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 1 });
    expect(await client.networkWatchersListAll({ subscriptionId: "sub" })).toEqual(WATCHER_LIST);
    expect(calls).toBe(2);
  });

  test("rethrows the last network error after exhausting retries", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      throw new Error("ENOTFOUND");
    };
    const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.networkWatchersListAll({ subscriptionId: "sub" })).rejects.toThrow("ENOTFOUND");
    expect(calls).toBe(3);
  });
});

describe("chaos: timeouts and aborts", () => {
  function hangingFetch(): { fetch: FetchLike; calls: number[] } {
    const calls: number[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      calls.push(1);
      const signal = init?.signal;
      return new Promise<Response>((_resolve, reject) => {
        if (!signal) {
          return;
        }
        if (signal.aborted) {
          reject(new Error("aborted"));
          return;
        }
        signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
      });
    };
    return { fetch: fetchImpl, calls };
  }

  test("AbortController timeout aborts a hanging request with a TimeoutError", async () => {
    const { fetch, calls } = hangingFetch();
    const client = new OrchidClient({ fetch, timeoutMs: 20, maxRetries: 0 });
    const error = await client.networkWatchersListAll({ subscriptionId: "sub" }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(error instanceof Error ? error.message : "").toContain("timed out after 20ms");
    expect(calls).toHaveLength(1);
  });

  test("a timed-out attempt is retried and can succeed", async () => {
    const hanging = hangingFetch();
    let calls = 0;
    const fetchImpl: FetchLike = async (input, init) => {
      calls += 1;
      if (calls === 1) {
        return hanging.fetch(input, init);
      }
      return json(WATCHER_LIST);
    };
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 20, baseDelayMs: 1, maxRetries: 1 });
    expect(await client.networkWatchersListAll({ subscriptionId: "sub" })).toEqual(WATCHER_LIST);
    expect(calls).toBe(2);
  });

  test("a pre-aborted caller signal dispatches nothing", async () => {
    const controller = new AbortController();
    controller.abort();
    const { fetch, calls } = hangingFetch();
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.networkWatchersListAll({ subscriptionId: "sub" }, { signal: controller.signal })
    ).rejects.toThrow("aborted by caller");
    expect(calls).toHaveLength(0);
  });

  test("a mid-flight caller abort is not retried", async () => {
    const controller = new AbortController();
    let calls = 0;
    const fetchImpl: FetchLike = (_input, init) => {
      calls += 1;
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
        controller.abort();
      });
    };
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 3 });
    await expect(
      client.networkWatchersListAll({ subscriptionId: "sub" }, { signal: controller.signal })
    ).rejects.toThrow("aborted by caller");
    expect(calls).toBe(1);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 response is rejected", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.networkWatchersGet(PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("malformed JSON on an error response is preserved as redacted text", async () => {
    const { fetch } = mockFetch(() => new Response("<html>bad gateway</html>", { status: 400 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.networkWatchersGet(PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("an empty 204 body resolves to undefined", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    expect(await client.networkWatchersDelete(PARAMS)).toBeUndefined();
  });

  test("an empty 202 body resolves to undefined", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    expect(await client.packetCapturesStop(CAPTURE_PARAMS)).toBeUndefined();
  });

  test("an empty 200 body resolves to undefined", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    expect(
      await client.networkWatchersGetFlowLogStatus({ ...PARAMS, body: { targetResourceId: "/vm1" } })
    ).toBeUndefined();
  });

  test("a truncated JSON body is treated as malformed", async () => {
    const { fetch } = mockFetch(() => new Response('{"value":[', { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.networkWatchersList(PARAMS)).rejects.toThrow("Malformed JSON response");
  });
});

describe("chaos: OAuth refresh races", () => {
  test("concurrent requests share a single in-flight refresh", async () => {
    let refreshes = 0;
    const tokenProvider = async (): Promise<string> => {
      refreshes += 1;
      await delay(5);
      return `token-${refreshes}`;
    };
    const { fetch, calls } = mockFetch(() => json(WATCHER_LIST));
    const client = new OrchidClient({ fetch, tokenProvider });
    await Promise.all([
      client.networkWatchersList(PARAMS),
      client.packetCapturesList(PARAMS),
      client.networkWatchersListAll({ subscriptionId: "sub" }),
      client.networkWatchersGet(PARAMS),
      client.packetCapturesGet(CAPTURE_PARAMS),
    ]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(5);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });

  test("concurrent 401 responses coalesce into one forced refresh", async () => {
    let refreshes = 0;
    const tokenProvider = async (): Promise<string> => {
      refreshes += 1;
      await delay(5);
      return `token-${refreshes}`;
    };
    const { fetch, calls } = mockFetch((_url, _init, call) => (call <= 2 ? json({}, 401) : json(WATCHER_LIST)));
    const client = new OrchidClient({ fetch, tokenProvider, maxRetries: 1 });
    await Promise.all([client.networkWatchersList(PARAMS), client.networkWatchersList(PARAMS)]);
    expect(refreshes).toBe(2);
    expect(calls).toHaveLength(4);
    expect(calls[2]?.headers.get("Authorization")).toBe("Bearer token-2");
    expect(calls[3]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("a failed refresh is not cached and the next request retries it", async () => {
    let attempts = 0;
    const tokenProvider = async (): Promise<string> => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("token endpoint down");
      }
      return "token-recovered";
    };
    const { fetch, calls } = mockFetch(() => json(WATCHER_LIST));
    const client = new OrchidClient({ fetch, tokenProvider, timeoutMs: 5000, maxRetries: 0 });
    const started = performance.now();
    await expect(client.networkWatchersList(PARAMS)).rejects.toThrow("token endpoint down");
    expect(performance.now() - started).toBeLessThan(1000);
    expect(calls).toHaveLength(0);
    expect(await client.networkWatchersList(PARAMS)).toEqual(WATCHER_LIST);
    expect(attempts).toBe(2);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-recovered");
  });

  test("a 401 without a token provider is surfaced immediately", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, accessToken: "static-token", maxRetries: 2 });
    const error = await client.networkWatchersList(PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
    }
    expect(calls).toHaveLength(1);
  });

  test("a repeated 401 after refresh is not retried forever", async () => {
    let refreshes = 0;
    const tokenProvider = async (): Promise<string> => {
      refreshes += 1;
      return `token-${refreshes}`;
    };
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, tokenProvider, maxRetries: 0 });
    const error = await client.networkWatchersList(PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(calls).toHaveLength(2);
    expect(refreshes).toBe(2);
  });
});

describe("chaos: stateful retry sequences", () => {
  test("walks 503 then 429 then 200 against a stateful server", async () => {
    const server = new StatefulServer([
      () => json({ code: "ServiceUnavailable" }, 503),
      () => json({ code: "TooManyRequests" }, 429, { "Retry-After": "0.01" }),
      () => json(WATCHER_LIST),
    ]);
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 3 });
    expect(await client.networkWatchersListAll({ subscriptionId: "sub" })).toEqual(WATCHER_LIST);
    expect(server.hits).toHaveLength(3);
  });

  test("retries preserve the HTTP method, body and headers", async () => {
    const session: PacketCaptureResult = { name: "pc1", properties: { target: "/vm1", storageLocation: {} } };
    const { fetch, calls } = mockFetch((_url, _init, call) => (call === 1 ? json({}, 502) : json(session, 201)));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1, accessToken: "tok" });
    await client.packetCapturesCreate({
      ...CAPTURE_PARAMS,
      body: { properties: { target: "/vm1", storageLocation: { filePath: "/tmp/pc1.cap" } } },
    });
    expect(calls).toHaveLength(2);
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[1]?.body).toBe(calls[0]?.body);
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer tok");
  });

  test("parallel requests each exhaust their own retry budget independently", async () => {
    const script = [503, 503, 200, 200];
    const { fetch, calls } = mockFetch(() => {
      const status = script.shift() ?? 200;
      return status === 200 ? json(WATCHER_LIST) : json({}, status);
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const results = await Promise.all([
      client.networkWatchersListAll({ subscriptionId: "sub" }),
      client.networkWatchersListAll({ subscriptionId: "sub" }),
    ]);
    expect(results).toEqual([WATCHER_LIST, WATCHER_LIST]);
    expect(calls).toHaveLength(4);
  });
});

describe("chaos: MCP server under failure", () => {
  test("MCP reports a 429 exhaustion as a status-prefixed error", async () => {
    const { fetch } = mockFetch(() => json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }));
    const server = createMcpServer(new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 }));
    const result = await server.callTool("network_watchers_list", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("MCP reports malformed JSON as an error result", async () => {
    const { fetch } = mockFetch(() => new Response("{oops", { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("packet_captures_list", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });

  test("MCP serializes an empty 202 stop result as null", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("packet_captures_stop", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
      packetCaptureName: "pc1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("POST");
  });

  test("MCP recovers from a transient 503 on a later tool call", async () => {
    const server = new StatefulServer([() => json({}, 503), () => json(WATCHER_LIST)]);
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 }));
    const result = await mcp.callTool("network_watchers_list_all", { subscriptionId: "sub" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(WATCHER_LIST));
  });
});
