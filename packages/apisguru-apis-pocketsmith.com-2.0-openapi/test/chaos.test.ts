import { describe, expect, test } from "bun:test";
import { ApiError, createClient, parseRetryAfter } from "../src/client.js";
import { createRefreshFetch, createRefreshingClient, createSingleFlight } from "../src/auth.js";
import { callTool, createToolContext } from "../src/mcp.js";
import { startMock, withMock } from "./mock-server.js";

describe("chaos: transient HTTP failures", () => {
  test("retries a 502 and then succeeds", async () => {
    await withMock([{ status: 502 }, { body: JSON.stringify({ id: 1, title: "Recovered" }) }], async (mock) => {
      const client = createClient({ baseUrl: mock.baseUrl, baseDelayMs: 1 });
      const account = await client.getAccount(1);
      expect(account.title).toBe("Recovered");
      expect(mock.calls.length).toBe(2);
    });
  });

  test("retries a 503 and then succeeds", async () => {
    await withMock([{ status: 503 }, { body: JSON.stringify([{ id: 2 }]) }], async (mock) => {
      const client = createClient({ baseUrl: mock.baseUrl, baseDelayMs: 1 });
      const accounts = await client.listUserAccounts(2);
      expect(accounts.length).toBe(1);
      expect(mock.calls.length).toBe(2);
    });
  });

  test("retries a 504 and then succeeds", async () => {
    await withMock([{ status: 504 }, { body: JSON.stringify({ id: "NZD" }) }], async (mock) => {
      const client = createClient({ baseUrl: mock.baseUrl, baseDelayMs: 1 });
      const currency = await client.getCurrency("NZD");
      expect(currency.id).toBe("NZD");
      expect(mock.calls.length).toBe(2);
    });
  });

  test("walks through a 502, 503 and 504 sequence before succeeding", async () => {
    await withMock(
      [{ status: 502 }, { status: 503 }, { status: 504 }, { body: JSON.stringify({ id: 3 }) }],
      async (mock) => {
        const client = createClient({ baseUrl: mock.baseUrl, baseDelayMs: 1, maxRetries: 3 });
        const institution = await client.getInstitution(3);
        expect(institution.id).toBe(3);
        expect(mock.calls.length).toBe(4);
      }
    );
  });

  test("throws the last ApiError once retries are exhausted", async () => {
    await withMock([{ status: 503, body: JSON.stringify({ error: "upstream" }) }], async (mock) => {
      const client = createClient({ baseUrl: mock.baseUrl, baseDelayMs: 1, maxRetries: 1 });
      const failure = client.getAccount(1);
      await expect(failure).rejects.toBeInstanceOf(ApiError);
      try {
        await failure;
      } catch (error) {
        expect((error as ApiError).status).toBe(503);
        expect((error as ApiError).body).toEqual({ error: "upstream" });
      }
      expect(mock.calls.length).toBe(2);
    });
  });

  test("does not retry a 500", async () => {
    await withMock([{ status: 500, body: "boom" }], async (mock) => {
      const client = createClient({ baseUrl: mock.baseUrl, baseDelayMs: 1 });
      await expect(client.getAccount(1)).rejects.toBeInstanceOf(ApiError);
      expect(mock.calls.length).toBe(1);
    });
  });

  test("retries after a transport error and then succeeds", async () => {
    let calls = 0;
    const flaky = async (): Promise<Response> => {
      calls += 1;
      if (calls === 1) throw new Error("connection reset");
      return new Response(JSON.stringify({ id: 9 }), { status: 200 });
    };
    const client = createClient({ baseUrl: "https://flaky.test/v2", fetch: flaky, baseDelayMs: 1 });
    const user = await client.getUser(9);
    expect(user.id).toBe(9);
    expect(calls).toBe(2);
  });
});

describe("chaos: rate limiting", () => {
  test("honours a fractional Retry-After before retrying", async () => {
    await withMock(
      [{ status: 429, headers: { "retry-after": "0.02" } }, { body: JSON.stringify([{ identifier: "UTC" }]) }],
      async (mock) => {
        const client = createClient({ baseUrl: mock.baseUrl, baseDelayMs: 1 });
        const started = performance.now();
        const zones = await client.listTimeZones();
        const elapsed = performance.now() - started;
        expect(zones.length).toBe(1);
        expect(elapsed).toBeGreaterThanOrEqual(15);
        expect(mock.calls.length).toBe(2);
      }
    );
  });

  test("accepts an HTTP-date Retry-After", async () => {
    const past = new Date(Date.now() - 1000).toUTCString();
    await withMock([{ status: 429, headers: { "retry-after": past } }, { body: "[]" }], async (mock) => {
      const client = createClient({ baseUrl: mock.baseUrl, baseDelayMs: 1 });
      const currencies = await client.listCurrencies();
      expect(currencies.length).toBe(0);
      expect(mock.calls.length).toBe(2);
    });
  });

  test("caps an absurd Retry-After at the maximum backoff", () => {
    expect(parseRetryAfter("99999")).toBe(2000);
    expect(parseRetryAfter("1")).toBe(1000);
    expect(parseRetryAfter("")).toBe(0);
  });

  test("gives every concurrent caller its own retry budget", async () => {
    await withMock(
      [
        { status: 429, headers: { "retry-after": "0" } },
        { status: 429, headers: { "retry-after": "0" } },
        { body: JSON.stringify({ id: 1 }) },
        { body: JSON.stringify({ id: 2 }) },
      ],
      async (mock) => {
        const client = createClient({ baseUrl: mock.baseUrl, baseDelayMs: 1 });
        const results = await Promise.all([client.getAccount(1), client.getAccount(2)]);
        expect(results.map((account) => account.id)).toEqual([1, 2]);
        expect(mock.calls.length).toBe(4);
      }
    );
  });
});

describe("chaos: aborts and timeouts", () => {
  test("aborts a hanging request when the timeout elapses", async () => {
    await withMock([{ delayMs: 400, body: "{}" }], async (mock) => {
      const client = createClient({ baseUrl: mock.baseUrl, timeoutMs: 15, maxRetries: 0 });
      const started = performance.now();
      await expect(client.getAuthorisedUser()).rejects.toThrow();
      expect(performance.now() - started).toBeLessThan(300);
    });
  });

  test("aborts when the caller's signal fires", async () => {
    await withMock([{ delayMs: 400, body: "{}" }], async (mock) => {
      const client = createClient({ baseUrl: mock.baseUrl, timeoutMs: 5_000, maxRetries: 0 });
      const controller = new AbortController();
      const pending = client.request("GET", "/accounts/{id}", { id: 1 }, { signal: controller.signal });
      setTimeout(() => controller.abort(), 10);
      await expect(pending).rejects.toThrow();
    });
  });

  test("rejects immediately when the caller's signal is already aborted", async () => {
    await withMock([{ delayMs: 300, body: "{}" }], async (mock) => {
      const client = createClient({ baseUrl: mock.baseUrl, timeoutMs: 5_000, maxRetries: 0 });
      const controller = new AbortController();
      controller.abort();
      await expect(client.request("GET", "/me", undefined, { signal: controller.signal })).rejects.toThrow();
    });
  });
});

describe("chaos: malformed and empty bodies", () => {
  test("returns raw text for malformed JSON", async () => {
    await withMock([{ body: '{"id": 1, ' }], async (mock) => {
      const client = createClient({ baseUrl: mock.baseUrl });
      const result = await client.request("GET", "/me");
      expect(result).toBe('{"id": 1, ');
    });
  });

  test("returns undefined for an empty 204", async () => {
    await withMock([{ status: 204 }], async (mock) => {
      const client = createClient({ baseUrl: mock.baseUrl });
      const result = await client.deleteUserForecastCache(7);
      expect(result).toBeUndefined();
      expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/v2/users/7/forecast_cache");
    });
  });

  test("returns undefined for an empty 200 body", async () => {
    await withMock([{ status: 200, body: "" }], async (mock) => {
      const client = createClient({ baseUrl: mock.baseUrl });
      expect(await client.request("GET", "/currencies")).toBeUndefined();
    });
  });

  test("keeps a malformed error body as text on the ApiError", async () => {
    await withMock([{ status: 400, body: "<html>bad</html>" }], async (mock) => {
      const client = createClient({ baseUrl: mock.baseUrl });
      try {
        await client.getAccount(1);
        throw new Error("expected failure");
      } catch (error) {
        expect(error).toBeInstanceOf(ApiError);
        expect((error as ApiError).body).toBe("<html>bad</html>");
      }
    });
  });
});

describe("chaos: OAuth refresh races", () => {
  test("single-flight collapses concurrent refreshes into one", async () => {
    let runs = 0;
    const single = createSingleFlight(async () => {
      runs += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return runs;
    });
    const values = await Promise.all([single(), single(), single()]);
    expect(values).toEqual([1, 1, 1]);
    expect(runs).toBe(1);
    await single();
    expect(runs).toBe(2);
  });

  test("refreshes once for many concurrent 401 responses", async () => {
    const mock = startMock([
      { status: 401 },
      { status: 401 },
      { status: 401 },
      { body: "[]" },
      { body: "[]" },
      { body: "[]" },
    ]);
    let refreshes = 0;
    try {
      const client = createRefreshingClient({
        baseUrl: mock.baseUrl,
        refreshToken: async () => {
          refreshes += 1;
          await new Promise((resolve) => setTimeout(resolve, 10));
          return "fresh-token";
        },
      });
      const results = await Promise.all([client.listCurrencies(), client.listCurrencies(), client.listCurrencies()]);
      expect(results.length).toBe(3);
      expect(refreshes).toBe(1);
      const replays = mock.calls.slice(3);
      expect(replays.every((call) => call.auth === "Bearer fresh-token")).toBe(true);
    } finally {
      mock.stop();
    }
  });

  test("does not refresh on a non-401 response", async () => {
    await withMock([{ status: 404 }], async (mock) => {
      let refreshes = 0;
      const fetchImpl = createRefreshFetch(
        (input, init) => fetch(input, init),
        async () => {
          refreshes += 1;
          return "token";
        }
      );
      const response = await fetchImpl(`${mock.baseUrl}/accounts/1`);
      expect(response.status).toBe(404);
      expect(refreshes).toBe(0);
    });
  });

  test("resets single-flight after a failed refresh so the next call retries", async () => {
    let attempts = 0;
    const single = createSingleFlight(async () => {
      attempts += 1;
      if (attempts === 1) throw new Error("refresh failed");
      return "ok";
    });
    await expect(single()).rejects.toThrow("refresh failed");
    expect(await single()).toBe("ok");
    expect(attempts).toBe(2);
  });

  test("leaves the 401 response intact when the refresh yields no token", async () => {
    await withMock([{ status: 401, body: "unauthorised" }], async (mock) => {
      const fetchImpl = createRefreshFetch((input, init) => fetch(input, init), async () => "");
      const response = await fetchImpl(`${mock.baseUrl}/me`);
      expect(response.status).toBe(401);
      await response.text();
    });
  });

  test("rejects a refreshed token containing CRLF", async () => {
    await withMock([{ status: 401 }], async (mock) => {
      const fetchImpl = createRefreshFetch(
        (input, init) => fetch(input, init),
        async () => "bad\r\nX-Evil: 1"
      );
      await expect(fetchImpl(`${mock.baseUrl}/me`)).rejects.toThrow("Unsafe characters");
    });
  });

  test("uses a custom refresh header name when configured", async () => {
    await withMock([{ status: 401 }, { body: "{}" }], async (mock) => {
      const fetchImpl = createRefreshFetch(
        (input, init) => fetch(input, init),
        async () => "abc",
        { headerName: "x-api-token", scheme: "Token" }
      );
      const response = await fetchImpl(`${mock.baseUrl}/me`);
      expect(response.status).toBe(200);
      const last = mock.calls[mock.calls.length - 1];
      expect(last?.auth).toBeNull();
    });
  });

  test("refreshes through an MCP tool call end to end", async () => {
    const mock = startMock([{ status: 401 }, { body: JSON.stringify({ id: 42, login: "racer" }) }]);
    let refreshes = 0;
    try {
      const client = createRefreshingClient({
        baseUrl: mock.baseUrl,
        refreshToken: async () => {
          refreshes += 1;
          return "mcp-token";
        },
      });
      const result = await callTool("pocketsmith_getUser", { id: 42 }, { client });
      expect((result as { login: string }).login).toBe("racer");
      expect(refreshes).toBe(1);
      expect(mock.calls[1]?.auth).toBe("Bearer mcp-token");
    } finally {
      mock.stop();
    }
  });

  test("keeps a tool context usable after a chaos retry", async () => {
    await withMock([{ status: 503 }, { body: JSON.stringify({ id: 1, title: "Chaos" }) }], async (mock) => {
      const context = createToolContext({ baseUrl: mock.baseUrl, baseDelayMs: 1 });
      const account = await callTool("pocketsmith_getAccount", { id: 1 }, context);
      expect((account as { title: string }).title).toBe("Chaos");
      expect(mock.calls.length).toBe(2);
    });
  });
});
