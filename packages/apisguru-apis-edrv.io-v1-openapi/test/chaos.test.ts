import { describe, expect, test } from "bun:test";
import {
  EdrvAbortError,
  EdrvApiError,
  EdrvClient,
  EdrvNetworkError,
  EdrvParseError,
  EdrvTimeoutError,
  parseRetryAfter,
} from "../src/client";
import { MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";
import {
  asFetch,
  delay,
  hangingFetch,
  jsonResponse,
  makeClient,
  mockTransport,
  offlineFetch,
  settle,
  truncatedResponse,
} from "./support/mock";

describe("429 rate limiting and Retry-After backoff", () => {
  test("retries a 429 with Retry-After until the server recovers", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index < 2 ? jsonResponse(429, { message: "rate limited" }, { "Retry-After": "0.1" }) : jsonResponse(200, { ok: true })
    );
    const client = makeClient(fetch, { maxRetries: 3, baseDelayMs: 1 });
    await expect(client.getTokens()).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(3);
  });

  test("caps a hostile Retry-After hint at maxRetryAfterMs", async () => {
    const { fetch } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(429, { message: "slow" }, { "Retry-After": "3600" }) : jsonResponse(200, { ok: true })
    );
    const client = makeClient(fetch, { maxRetries: 1, maxRetryAfterMs: 20, baseDelayMs: 1 });
    const started = Date.now();
    await expect(client.getCommands()).resolves.toEqual({ ok: true });
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("falls back to exponential backoff when 429 has no Retry-After", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(429, { message: "slow" }) : jsonResponse(200, { ok: true })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 2 });
    await expect(client.getReservations()).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("exposes retryAfterMs on the error when retries are exhausted", async () => {
    const { fetch } = mockTransport(() => jsonResponse(429, { message: "slow" }, { "Retry-After": "2" }));
    const client = makeClient(fetch, { maxRetries: 0, maxRetryAfterMs: 5000 });
    const { error } = await settle(client.getVehicles());
    expect(error instanceof EdrvApiError).toBe(true);
    expect((error as EdrvApiError).status).toBe(429);
    expect((error as EdrvApiError).retryAfterMs).toBe(2000);
  });

  test("parses Retry-After delta seconds, HTTP dates and junk values", () => {
    const now = Date.parse("2024-01-01T00:00:00Z");
    expect(parseRetryAfter("3", now)).toBe(3000);
    expect(parseRetryAfter("Mon, 01 Jan 2024 00:00:10 GMT", now)).toBe(10_000);
    expect(parseRetryAfter("Mon, 01 Jan 2024 00:00:00 GMT", now)).toBeUndefined();
    expect(parseRetryAfter("not-a-date", now)).toBeUndefined();
    expect(parseRetryAfter("0", now)).toBeUndefined();
    expect(parseRetryAfter(null, now)).toBeUndefined();
  });
});

describe("502/503/504 transient outage retries", () => {
  for (const status of [502, 503, 504]) {
    test(`retries a ${status} outage and then succeeds`, async () => {
      const { fetch, calls } = mockTransport((_call, index) =>
        index === 0 ? jsonResponse(status, { message: "upstream down" }) : jsonResponse(200, { recovered: true })
      );
      const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
      await expect(client.getLocations()).resolves.toEqual({ recovered: true });
      expect(calls).toHaveLength(2);
    });
  }

  test("gives up after maxRetries consecutive 503 responses", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(503, { message: "unavailable" }));
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const { error } = await settle(client.getOrganizations());
    expect(error instanceof EdrvApiError).toBe(true);
    expect((error as EdrvApiError).status).toBe(503);
    expect(calls).toHaveLength(3);
  });

  test("does not retry a non-retryable 404", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(404, { message: "missing" }));
    const client = makeClient(fetch, { maxRetries: 3, baseDelayMs: 1 });
    const { error } = await settle(client.getDriver("drv-missing"));
    expect((error as EdrvApiError).status).toBe(404);
    expect(calls).toHaveLength(1);
  });

  test("does not retry a non-retryable 500", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(500, { message: "boom" }) : jsonResponse(200, { ok: true })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const { error } = await settle(client.getTransactions());
    expect(error instanceof EdrvApiError).toBe(true);
    expect((error as EdrvApiError).status).toBe(500);
    expect(calls).toHaveLength(1);
  });

  test("retries a transport failure and recovers", async () => {
    let attempts = 0;
    const flaky = asFetch(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new TypeError("fetch failed: ECONNRESET");
      }
      return jsonResponse(200, { ok: true });
    });
    const client = makeClient(flaky, { maxRetries: 1, baseDelayMs: 1 });
    await expect(client.getConnectors()).resolves.toEqual({ ok: true });
    expect(attempts).toBe(2);
  });

  test("wraps a permanent transport failure in EdrvNetworkError", async () => {
    const client = makeClient(offlineFetch, { maxRetries: 1, baseDelayMs: 1 });
    const { error } = await settle(client.getTokens());
    expect(error instanceof EdrvNetworkError).toBe(true);
  });
});

describe("AbortController timeouts and caller aborts", () => {
  test("aborts a hanging request with EdrvTimeoutError", async () => {
    const client = makeClient(hangingFetch, { timeoutMs: 15 });
    const { error } = await settle(client.getChargeStations());
    expect(error instanceof EdrvTimeoutError).toBe(true);
    expect((error as EdrvTimeoutError).timeoutMs).toBe(15);
  });

  test("retries a timeout while attempts remain", async () => {
    let attempts = 0;
    const slowThenFast = asFetch(async (_input, init) => {
      attempts += 1;
      if (attempts === 1) {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")), { once: true });
        });
      }
      return jsonResponse(200, { ok: true });
    });
    const client = makeClient(slowThenFast, { timeoutMs: 15, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.getVehicles()).resolves.toEqual({ ok: true });
    expect(attempts).toBe(2);
  });

  test("stops immediately when the caller signal is already aborted", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { ok: true }));
    const client = makeClient(fetch);
    const controller = new AbortController();
    controller.abort();
    const { error } = await settle(client.request("GET", "/v1/drivers", { signal: controller.signal }));
    expect(error instanceof EdrvAbortError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("aborts an in-flight request through the caller signal", async () => {
    const client = makeClient(hangingFetch, { timeoutMs: 5000 });
    const controller = new AbortController();
    const pending = settle(client.request("GET", "/v1/realtime", { signal: controller.signal }));
    await delay(5);
    controller.abort();
    const { error } = await pending;
    expect(error instanceof EdrvAbortError).toBe(true);
  });

  test("surfaces a truncated response stream as a network failure", async () => {
    const client = makeClient(asFetch(() => Promise.resolve(truncatedResponse())), { maxRetries: 0 });
    const { error } = await settle(client.getTransactions());
    expect(error instanceof EdrvNetworkError).toBe(true);
  });
});

describe("malformed and empty payloads", () => {
  test("throws EdrvParseError on malformed JSON with a JSON content type", async () => {
    const malformed = asFetch(() =>
      Promise.resolve(new Response('{"broken": ', { status: 200, headers: { "Content-Type": "application/json" } }))
    );
    const client = makeClient(malformed);
    const { error } = await settle(client.getConfiguration("cfg-1"));
    expect(error instanceof EdrvParseError).toBe(true);
    expect((error as EdrvParseError).body).toBe('{"broken": ');
  });

  test("returns raw text when a non-JSON content type serves a non-JSON body", async () => {
    const plainText = asFetch(() =>
      Promise.resolve(new Response("pong", { status: 200, headers: { "Content-Type": "text/plain" } }))
    );
    const client = makeClient(plainText);
    await expect(client.getRealtime("jwt")).resolves.toBe("pong");
  });

  test("returns null for an empty 204 response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.deleteToken("tok-1")).resolves.toBeNull();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("returns null for a 200 with an empty body", async () => {
    const client = makeClient(asFetch(() => Promise.resolve(new Response("", { status: 200 }))));
    await expect(client.getVehicles()).resolves.toBeNull();
  });

  test("keeps a malformed error body as text instead of losing it", async () => {
    const gatewayHtml = asFetch(() =>
      Promise.resolve(new Response("<html>gateway</html>", { status: 502, headers: { "Content-Type": "text/html" } }))
    );
    const client = makeClient(gatewayHtml);
    const { error } = await settle(client.getDrivers());
    expect(error instanceof EdrvApiError).toBe(true);
    expect((error as EdrvApiError).status).toBe(502);
    expect((error as EdrvApiError).body).toBe("<html>gateway</html>");
  });

  test("does not pollute Object.prototype from a hostile JSON body", async () => {
    const hostile = '{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},"ok":true}';
    const hostileFetch = asFetch(() =>
      Promise.resolve(new Response(hostile, { status: 200, headers: { "Content-Type": "application/json" } }))
    );
    const client = makeClient(hostileFetch);
    const result = await client.getDrivers();
    const probe: { polluted?: boolean } = {};
    expect(probe.polluted).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(Object.prototype, "polluted")).toBe(false);
    expect(result).toMatchObject({ ok: true });
  });

  test("rejects CRLF header injection from caller supplied headers", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { ok: true }));
    const client = new EdrvClient({ fetch, token: "t", headers: { "X-Trace": "a\r\nX-Injected: 1" } });
    await expect(client.getDrivers()).rejects.toThrow("CR or LF");
    expect(calls).toHaveLength(0);
  });
});

describe("OAuth refresh race (single-flight)", () => {
  test("concurrent requests share exactly one token refresh", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { ok: true }));
    let refreshes = 0;
    const client = new EdrvClient({
      fetch,
      maxRetries: 0,
      getToken: async () => {
        refreshes += 1;
        await delay(10);
        return "shared-token";
      },
    });
    const results = await Promise.all([client.getDrivers(), client.getVehicles(), client.getTokens(), client.getOrganizations()]);
    expect(results).toHaveLength(4);
    expect(calls).toHaveLength(4);
    expect(refreshes).toBe(1);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer shared-token");
    }
  });

  test("a sequential request refreshes again after the flight settles", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { ok: true }));
    let refreshes = 0;
    const client = new EdrvClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getDrivers();
    await client.getVehicles();
    expect(refreshes).toBe(2);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("a rejected refresh does not poison later requests", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, { ok: true }));
    let attempts = 0;
    const client = new EdrvClient({
      fetch,
      maxRetries: 0,
      getToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "recovered-token";
      },
    });
    await expect(client.getDrivers()).rejects.toThrow("refresh failed");
    await expect(client.getVehicles()).resolves.toEqual({ ok: true });
    expect(attempts).toBe(2);
  });

  test("re-authenticates once after a 401 and replays the request", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(401, { message: "expired" }) : jsonResponse(200, { ok: true })
    );
    let refreshes = 0;
    const client = new EdrvClient({
      fetch,
      maxRetries: 1,
      getToken: () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await expect(client.getDriver("drv-1")).resolves.toEqual({ ok: true });
    expect(refreshes).toBe(2);
    expect(calls).toHaveLength(2);
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("does not loop forever on repeated 401 responses", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(401, { message: "expired" }));
    const client = new EdrvClient({ fetch, maxRetries: 1, getToken: () => "always-401" });
    const { error } = await settle(client.getDriver("drv-1"));
    expect((error as EdrvApiError).status).toBe(401);
    expect(calls.length).toBeLessThanOrEqual(3);
  });

  test("a static token never invokes the supplier", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, { ok: true }));
    let refreshes = 0;
    const client = new EdrvClient({
      fetch,
      token: "static",
      getToken: () => {
        refreshes += 1;
        return "dynamic";
      },
    });
    await client.getTokens();
    expect(refreshes).toBe(0);
  });
});

describe("chaos through the MCP layer", () => {
  test("an MCP tool surfaces SDK retry behaviour transparently", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, { ok: true })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    await expect(callMcpTool("get_charge_stations", { online: true }, client)).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("an MCP tool rejects a hostile path parameter before any network call", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { ok: true }));
    const client = makeClient(fetch);
    const tool = MCP_TOOLS_BY_NAME.get("delete_driver");
    expect(tool).toBeDefined();
    await expect(callMcpTool("delete_driver", { id: "../../admin" }, client)).rejects.toThrow("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });

  test("an MCP tool propagates the timeout error from the SDK", async () => {
    const client = makeClient(hangingFetch, { timeoutMs: 10 });
    const { error } = await settle(callMcpTool("get_vehicle_battery", { id: "veh-1" }, client));
    expect(error instanceof EdrvTimeoutError).toBe(true);
  });
});
