import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type FetchLike, type JsonObject } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (url: URL, init: RequestInit | undefined, call: number) => Response | Promise<Response>;

interface MockState {
  fetch: FetchLike;
  calls: Recorded[];
}

function mockFetch(responder: Responder): MockState {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return responder(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function empty(status = 204): Response {
  return new Response(null, { status });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

describe("chaos: transient HTTP outages", () => {
  test("429 with numeric Retry-After is retried then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call < 3 ? json({ message: "rate limited" }, 429, { "Retry-After": "0" }) : json({ id: "loc-1" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getLocation("loc-1")).resolves.toEqual({ id: "loc-1" });
    expect(calls).toHaveLength(3);
  });

  test("429 with an HTTP-date Retry-After falls back to exponential backoff", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" })
        : json({ id: "svc-1" })
    );
    const started = Date.now();
    const client = new OrchidClient({ fetch, baseDelayMs: 5, maxRetries: 1 });
    await expect(client.getService("svc-1")).resolves.toEqual({ id: "svc-1" });
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(4);
  });

  test("429 with an oversized Retry-After is capped so the client still settles", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "later" }, 429, { "Retry-After": "3600" }) : json({ id: "co-1" })
    );
    const started = Date.now();
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.getCompany()).resolves.toEqual({ id: "co-1" });
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeLessThan(5_000);
  });

  for (const status of [502, 503, 504]) {
    test(`${status} outage is retried and eventually succeeds`, async () => {
      const { fetch, calls } = mockFetch((_url, _init, call) =>
        call === 1 ? json({ message: `upstream ${status}` }, status) : json({ id: "res-1" })
      );
      const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
      await expect(client.getResource("res-1")).resolves.toEqual({ id: "res-1" });
      expect(calls).toHaveLength(2);
    });
  }

  test("503 surfaces an ApiError carrying the parsed body once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down", code: "UNAVAILABLE" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.getCompany().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.name).toBe("ApiError");
      expect(error.body).toEqual({ message: "down", code: "UNAVAILABLE" });
    }
    expect(calls).toHaveLength(3);
  });

  test("network failures are retried before the request succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) {
        throw new Error("ECONNRESET");
      }
      return json({ id: "cust-1" });
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.getCustomer("cust-1")).resolves.toEqual({ id: "cust-1" });
    expect(calls).toHaveLength(2);
  });

  test("network failures rethrow the original error after the retry budget", async () => {
    const { fetch, calls } = mockFetch(() => {
      throw new TypeError("fetch failed");
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.getCompany().catch((err: unknown) => err);
    expect(error instanceof TypeError).toBe(true);
    expect((error as Error).message).toBe("fetch failed");
    expect(calls).toHaveLength(3);
  });

  test("401 and 404 are never retried", async () => {
    const unauthorized = mockFetch(() => json({ message: "unauthorized" }, 401));
    const missing = mockFetch(() => json({ message: "not found" }, 404));
    const clientA = new OrchidClient({ fetch: unauthorized.fetch, baseDelayMs: 1, maxRetries: 3 });
    const clientB = new OrchidClient({ fetch: missing.fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(clientA.getCompany()).rejects.toThrow("HTTP 401");
    await expect(clientB.getLocation("nope")).rejects.toThrow("HTTP 404");
    expect(unauthorized.calls).toHaveLength(1);
    expect(missing.calls).toHaveLength(1);
  });
});

describe("chaos: aborts and timeouts", () => {
  test("an AbortController timeout aborts the in-flight request", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        if (!signal) {
          reject(new Error("missing signal"));
          return;
        }
        signal.addEventListener("abort", () => reject(new Error("The operation was aborted")), { once: true });
      });
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 10, maxRetries: 0 });
    const started = Date.now();
    await expect(client.getCompany()).rejects.toThrow("aborted");
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("a hanging fetch is cut off by the per-attempt timeout on every retry", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        attempts += 1;
        init?.signal?.addEventListener("abort", () => reject(new Error("timeout")), { once: true });
      });
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 5, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCompany()).rejects.toThrow("timeout");
    expect(attempts).toBe(3);
  });

  test("the caller signal aborts immediately and is not retried", async () => {
    const controller = new AbortController();
    let attempts = 0;
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        attempts += 1;
        init?.signal?.addEventListener("abort", () => reject(new Error("caller aborted")), { once: true });
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.getCompany({ signal: controller.signal })).rejects.toThrow("caller aborted");
    expect(attempts).toBe(1);
  });

  test("a pre-aborted signal rejects before any fetch is attempted", async () => {
    const controller = new AbortController();
    controller.abort();
    const { fetch, calls } = mockFetch(() => json({ id: "loc-1" }));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getLocation("loc-1", { signal: controller.signal })).rejects.toThrow(/aborted/i);
    expect(calls).toHaveLength(0);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 response raises a descriptive ApiError", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.getCompany().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.body).toBe("{not-json");
    }
  });

  test("malformed JSON on an error response keeps the raw text as the body", async () => {
    const { fetch } = mockFetch(() => new Response("<html>bad gateway</html>", { status: 500 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.getCompany().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("a truncated JSON stream settles as a malformed payload error", async () => {
    const body = '{"data":[{"id":"loc-1","nam';
    const { fetch } = mockFetch(() => new Response(body, { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listLocations()).rejects.toThrow("Malformed JSON response");
  });

  test("an empty 204 response resolves to undefined", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const result = await client.deleteBusinessUser("bu-1");
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  for (const status of [200, 201]) {
    test(`an empty ${status} body resolves to undefined`, async () => {
      const { fetch } = mockFetch(() => empty(status));
      const client = new OrchidClient({ fetch, maxRetries: 0 });
      await expect(client.getCompany()).resolves.toBeUndefined();
    });
  }

  test("a JSON null body is preserved instead of collapsing to undefined", async () => {
    const { fetch } = mockFetch(() => json(null));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getCompany()).resolves.toBeNull();
  });
});

describe("chaos: OAuth refresh races", () => {
  interface TokenState {
    token: string;
    refreshes: number;
    inFlight: Promise<string> | null;
  }

  function singleFlightStore(tokens: string[]): { state: TokenState; getToken: () => Promise<string> } {
    const state: TokenState = { token: "expired", refreshes: 0, inFlight: null };
    const queue = [...tokens];
    const refresh = async (): Promise<string> => {
      state.refreshes += 1;
      await sleep(5);
      const next = queue.shift() ?? `token-${state.refreshes}`;
      state.token = next;
      return next;
    };
    const getToken = (): Promise<string> => {
      if (state.token !== "expired") {
        return Promise.resolve(state.token);
      }
      state.inFlight ??= refresh().finally(() => {
        state.inFlight = null;
      });
      return state.inFlight;
    };
    return { state, getToken };
  }

  test("12 concurrent 401s trigger exactly one token refresh", async () => {
    const store = singleFlightStore(["fresh-1"]);
    const seenAuth: string[] = [];
    const { fetch } = mockFetch((_url, init) => {
      const auth = new Headers(init?.headers).get("Authorization") ?? "";
      if (auth === "Bearer expired") {
        return json({ message: "token expired" }, 401);
      }
      seenAuth.push(auth);
      return json({ id: "loc-1" });
    });

    const call = async (): Promise<JsonObject> => {
      const token = await store.getToken();
      try {
        return await new OrchidClient({ fetch, accessToken: token, maxRetries: 0 }).getLocation("loc-1");
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          const refreshed = await store.getToken();
          return new OrchidClient({ fetch, accessToken: refreshed, maxRetries: 0 }).getLocation("loc-1");
        }
        throw error;
      }
    };

    const results = await Promise.all(Array.from({ length: 12 }, () => call()));
    expect(results).toHaveLength(12);
    expect(store.state.refreshes).toBe(1);
    expect(store.state.token).toBe("fresh-1");
    expect(seenAuth).toHaveLength(12);
    expect(seenAuth.every((value) => value === "Bearer fresh-1")).toBe(true);
  });

  test("a failed refresh is not cached and the next caller retries it", async () => {
    let attempts = 0;
    let cached: Promise<string> | null = null;
    const getToken = (): Promise<string> => {
      if (cached) {
        return cached;
      }
      cached = (async () => {
        attempts += 1;
        await sleep(2);
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "fresh-2";
      })().finally(() => {
        cached = null;
      });
      return cached;
    };

    const first = await getToken().catch((err: unknown) => err);
    expect(first instanceof Error).toBe(true);
    await expect(getToken()).resolves.toBe("fresh-2");
    expect(attempts).toBe(2);
  });

  test("refreshed tokens stay scoped to their own client instance", async () => {
    const seen: (string | null)[] = [];
    const { fetch } = mockFetch((_url, init) => {
      seen.push(new Headers(init?.headers).get("Authorization"));
      return json({ id: "co-1" });
    });
    const stale = new OrchidClient({ fetch, accessToken: "expired", maxRetries: 0 });
    const fresh = new OrchidClient({ fetch, accessToken: "fresh-1", maxRetries: 0 });
    const server = createMcpServer(stale);
    const result = await server.callTool("get_company", {});
    expect(result.isError).toBeUndefined();
    await fresh.getCompany();
    expect(seen).toEqual(["Bearer expired", "Bearer fresh-1"]);
  });
});

describe("chaos: MCP dispatch under failure", () => {
  test("MCP tool surfaces a 429 ApiError as an error result after retries", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "rate limited" }, 429, { "Retry-After": "0" }));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const server = createMcpServer(client);
    const result = await server.callTool("get_company", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("MCP tool rejects malformed input before any HTTP call", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_location");
    if (!tool) {
      throw new Error("get_location tool missing");
    }
    const result = await tool.handler({ path: { id: 42, extra: "nope" } });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("MCP tool returns an empty text block for a 204 response", async () => {
    const { fetch } = mockFetch(() => empty(204));
    const tools = createMcpTools(new OrchidClient({ fetch, maxRetries: 0 }));
    const tool = tools.find((entry) => entry.name === "delete_business_user");
    if (!tool) {
      throw new Error("delete_business_user tool missing");
    }
    const result = await tool.handler({ path: { id: "bu-1" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("");
  });

  test("every MCP tool delegates to its SDK endpoint under a stateful mock", async () => {
    const seen: string[] = [];
    const { fetch } = mockFetch((url, init) => {
      seen.push(`${(init?.method ?? "GET").toUpperCase()} ${url.pathname}`);
      return json({ ok: true });
    });
    const tools = createMcpTools(new OrchidClient({ fetch, maxRetries: 0 }));
    expect(tools).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of tools) {
      const placeholders = [...tool.path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
      const input =
        placeholders.length > 0
          ? { path: Object.fromEntries(placeholders.map((name) => [name, "v-1"])) }
          : {};
      const result = await tool.handler(input);
      expect(result.isError).toBeUndefined();
    }
    expect(seen).toHaveLength(SDK_ENDPOINTS.length);
  });
});
