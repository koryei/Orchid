/**
 * OAuth refresh race suite: a burst of concurrent callers must perform exactly
 * one token request, failures must never be cached, and invalidation must
 * rotate the token exactly once. The mock routes token traffic separately from
 * SDK traffic so interleaving is deterministic.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { CostExplorerClient } from "../src/client";
import { singleFlight, type SingleFlight } from "../src/security";
import { jsonScript, startMock, type MockHandle, type MockRoute, type MockScript } from "./mock-server";

const PERIOD = { Start: "2024-01-01", End: "2024-02-01" };
const TOKEN_PATH = "/oauth2/token";

let mock: MockHandle | null = null;

function server(scripts: MockScript[], tokenScripts: MockScript[]): MockHandle {
  const routes: MockRoute[] = [{ match: TOKEN_PATH, scripts: tokenScripts }];
  mock = startMock(scripts, routes);
  return mock;
}

function tokenRefresh(handle: MockHandle, counter: { value: number }): SingleFlight<string> {
  return singleFlight(async () => {
    counter.value += 1;
    const res = await fetch(`${handle.baseUrl}${TOKEN_PATH}`, { method: "POST", body: "grant_type=refresh" });
    if (!res.ok) {
      throw new Error(`refresh failed with ${res.status}`);
    }
    const body = (await res.json()) as { access_token: string };
    return body.access_token;
  });
}

function tokenRequests(handle: MockHandle): number {
  return handle.requests.filter((request) => request.url.includes(TOKEN_PATH)).length;
}

afterEach(() => {
  mock?.stop();
  mock = null;
});

describe("chaos: OAuth refresh race", () => {
  test("collapses a burst of concurrent refreshes into one HTTP token call", async () => {
    const handle = server([], [jsonScript({ access_token: "token-1", expires_in: 3600 })]);
    const counter = { value: 0 };
    const refresh = tokenRefresh(handle, counter);

    const tokens = await Promise.all(Array.from({ length: 8 }, () => refresh.run()));

    expect(counter.value).toBe(1);
    expect(tokenRequests(handle)).toBe(1);
    expect(new Set(tokens).size).toBe(1);
    expect(tokens[0]).toBe("token-1");
  });

  test("serves later callers from cache without another HTTP call", async () => {
    const handle = server([], [jsonScript({ access_token: "token-1" })]);
    const counter = { value: 0 };
    const refresh = tokenRefresh(handle, counter);

    expect(await refresh.run()).toBe("token-1");
    expect(await refresh.run()).toBe("token-1");

    expect(counter.value).toBe(1);
    expect(tokenRequests(handle)).toBe(1);
  });

  test("rotates the token after invalidate and refreshes exactly once more", async () => {
    const handle = server([], [jsonScript({ access_token: "token-1" }), jsonScript({ access_token: "token-2" })]);
    const counter = { value: 0 };
    const refresh = tokenRefresh(handle, counter);

    expect(await refresh.run()).toBe("token-1");
    refresh.invalidate();
    const [first, second] = await Promise.all([refresh.run(), refresh.run()]);

    expect(first).toBe("token-2");
    expect(second).toBe("token-2");
    expect(counter.value).toBe(2);
    expect(tokenRequests(handle)).toBe(2);
  });

  test("double invalidate still performs only one refresh", async () => {
    const handle = server([], [jsonScript({ access_token: "token-1" }), jsonScript({ access_token: "token-2" })]);
    const counter = { value: 0 };
    const refresh = tokenRefresh(handle, counter);

    await refresh.run();
    refresh.invalidate();
    refresh.invalidate();

    expect(await refresh.run()).toBe("token-2");
    expect(counter.value).toBe(2);
    expect(tokenRequests(handle)).toBe(2);
  });

  test("does not cache a failed refresh so the next burst retries", async () => {
    const handle = server([], [{ status: 500, body: "boom" }, jsonScript({ access_token: "token-ok" })]);
    const counter = { value: 0 };
    const refresh = tokenRefresh(handle, counter);

    const failed = await Promise.allSettled([refresh.run(), refresh.run()]);
    expect(failed.every((entry) => entry.status === "rejected")).toBe(true);
    expect(await refresh.run()).toBe("token-ok");
    expect(tokenRequests(handle)).toBe(2);
  });

  test("a refresh racing a 429 retry still resolves once", async () => {
    const handle = server(
      [{ status: 429, headers: { "Retry-After": "0" } }, jsonScript({ Tags: [] })],
      [jsonScript({ access_token: "token-R" })]
    );
    const counter = { value: 0 };
    const refresh = tokenRefresh(handle, counter);
    const client = new CostExplorerClient({ baseUrl: handle.baseUrl, maxRetries: 1 });

    const [token, res] = await Promise.all([
      refresh.run(),
      client.getTags({ TimePeriod: PERIOD }),
      refresh.run(),
    ]);

    expect(token).toBe("token-R");
    expect(res.Tags).toEqual([]);
    expect(counter.value).toBe(1);
    expect(tokenRequests(handle)).toBe(1);
    expect(handle.requests).toHaveLength(3);
  });

  test("refresh token never leaks into a thrown SDK error", async () => {
    const handle = server([jsonScript({ __type: "UnrecognizedClientException" }, 400)], []);
    const client = new CostExplorerClient({
      baseUrl: handle.baseUrl,
      headers: { Authorization: "Bearer super-secret-token-value" },
      maxRetries: 0,
    });

    let message = "";
    try {
      await client.getTags({ TimePeriod: PERIOD });
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }

    expect(message).not.toContain("super-secret-token-value");
    expect(handle.requests).toHaveLength(1);
  });
});
