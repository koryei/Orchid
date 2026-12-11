/**
 * OAuth refresh race suite.
 *
 * The token provider must collapse concurrent refreshes into a single flight,
 * never serve a stale token after invalidation, and never leak a token into an
 * error message or a foreign header.
 */
import { describe, expect, test } from "bun:test";
import { ManagementApiError, ManagementServiceClient, TokenProvider } from "../src/client";
import { createSingleFlight } from "../src/security";
import { jsonResponse, scriptedFetch } from "./chaos-mock";

function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void; reject: (error: unknown) => void } {
  let resolve: (value: T) => void = () => {};
  let reject: (error: unknown) => void = () => {};
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("oauth: single-flight refresh", () => {
  test("collapses ten concurrent refreshes into one", async () => {
    let refreshes = 0;
    const gate = deferred<void>();
    const provider = new TokenProvider(async () => {
      refreshes += 1;
      await gate.promise;
      return `token-${refreshes}`;
    });
    const pending = Promise.all(Array.from({ length: 10 }, () => provider.getToken()));
    gate.resolve();
    const tokens = await pending;
    expect(refreshes).toBe(1);
    expect(new Set(tokens).size).toBe(1);
  });

  test("serves the cached token without refreshing again", async () => {
    let refreshes = 0;
    const provider = new TokenProvider(async () => {
      refreshes += 1;
      return "cached";
    });
    expect(await provider.getToken()).toBe("cached");
    expect(await provider.getToken()).toBe("cached");
    expect(refreshes).toBe(1);
  });

  test("invalidate forces exactly one new refresh", async () => {
    let refreshes = 0;
    const provider = new TokenProvider(async () => {
      refreshes += 1;
      return `token-${refreshes}`;
    });
    await provider.getToken();
    provider.invalidate();
    const tokens = await Promise.all([provider.getToken(), provider.getToken(), provider.getToken()]);
    expect(refreshes).toBe(2);
    expect(new Set(tokens)).toEqual(new Set(["token-2"]));
  });

  test("invalidate during an in-flight refresh is honored by the next call", async () => {
    let refreshes = 0;
    const gate = deferred<void>();
    const provider = new TokenProvider(async () => {
      refreshes += 1;
      if (refreshes === 1) await gate.promise;
      return `token-${refreshes}`;
    });
    const first = provider.getToken();
    provider.invalidate();
    gate.resolve();
    expect(await first).toBe("token-1");
    expect(await provider.getToken()).toBe("token-2");
    expect(refreshes).toBe(2);
  });

  test("a failed refresh clears the flight so the next call retries", async () => {
    let refreshes = 0;
    const provider = new TokenProvider(async () => {
      refreshes += 1;
      if (refreshes === 1) throw new Error("refresh failed");
      return "token-2";
    });
    await expect(provider.getToken()).rejects.toThrow(/refresh failed/);
    expect(await provider.getToken()).toBe("token-2");
    expect(refreshes).toBe(2);
  });

  test("createSingleFlight shares one task between callers", async () => {
    let runs = 0;
    const gate = deferred<number>();
    const flight = createSingleFlight(async () => {
      runs += 1;
      return gate.promise;
    });
    const a = flight();
    const b = flight();
    gate.resolve(7);
    expect(await Promise.all([a, b])).toEqual([7, 7]);
    expect(runs).toBe(1);
    await flight();
    expect(runs).toBe(2);
  });
});

describe("oauth: refresh races through the client", () => {
  test("parallel SDK calls trigger a single refresh and all carry the token", async () => {
    let refreshes = 0;
    const seen: Array<string | null> = [];
    const provider = new TokenProvider(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return "bearer-1";
    });
    const inner = scriptedFetch(() => jsonResponse({ ok: true }));
    const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
      seen.push(new Headers(init?.headers).get("Authorization"));
      return inner(input, init);
    };
    const client = new ManagementServiceClient({
      fetch: impl as unknown as typeof globalThis.fetch,
      tokenProvider: provider,
    });
    await Promise.all([client.call("GET", "/me"), client.call("GET", "/me"), client.call("GET", "/me")]);
    expect(refreshes).toBe(1);
    expect(seen).toEqual(["bearer-1", "bearer-1", "bearer-1"]);
  });

  test("a refresh happening between retries reuses the same token", async () => {
    let refreshes = 0;
    const provider = new TokenProvider(async () => {
      refreshes += 1;
      return "bearer-retry";
    });
    let attempt = 0;
    const client = new ManagementServiceClient({
      fetch: scriptedFetch(() => {
        attempt += 1;
        return attempt === 1
          ? new Response("slow down", { status: 429, headers: { "Retry-After": "0" } })
          : jsonResponse({ ok: true });
      }),
      tokenProvider: provider,
      maxRetryDelayMs: 2,
    });
    await client.call("GET", "/me");
    expect(attempt).toBe(2);
    expect(refreshes).toBe(1);
  });

  test("uses a custom token header when configured", async () => {
    const provider = new TokenProvider(async () => "abc123", "X-Bearer");
    const headers: Array<string | null> = [];
    const impl = async (_input: string | URL | Request, init?: RequestInit): Promise<Response> => {
      headers.push(new Headers(init?.headers).get("X-Bearer"));
      return jsonResponse({ ok: true });
    };
    const client = new ManagementServiceClient({
      fetch: impl as unknown as typeof globalThis.fetch,
      tokenProvider: provider,
    });
    await client.call("GET", "/me");
    expect(headers).toEqual(["abc123"]);
    expect(provider.header).toBe("X-Bearer");
  });

  test("rejects a token carrying CRLF before it reaches the wire", async () => {
    const provider = new TokenProvider(async () => "bad\r\nX-Injected: 1");
    let requests = 0;
    const impl = async (): Promise<Response> => {
      requests += 1;
      return jsonResponse({ ok: true });
    };
    const client = new ManagementServiceClient({
      fetch: impl as unknown as typeof globalThis.fetch,
      tokenProvider: provider,
    });
    await expect(client.call("GET", "/me")).rejects.toThrow(/Unsafe header value/);
    expect(requests).toBe(0);
  });

  test("never leaks the bearer token into an error message", async () => {
    const token = "bearer-super-secret-token";
    const provider = new TokenProvider(async () => token);
    const client = new ManagementServiceClient({
      fetch: scriptedFetch(() => jsonResponse({ message: `denied for ${token}` }, 401)),
      tokenProvider: provider,
    });
    let caught: unknown;
    try {
      await client.call("GET", "/me");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ManagementApiError);
    expect((caught as ManagementApiError).message).not.toContain(token);
    expect((caught as ManagementApiError).status).toBe(401);
  });

  test("a refresh that resolves after invalidation still yields a usable token", async () => {
    let refreshes = 0;
    const provider = new TokenProvider(async () => {
      refreshes += 1;
      return `token-${refreshes}`;
    });
    const first = await provider.getToken();
    provider.invalidate();
    const second = await Promise.all([provider.getToken(), provider.getToken()]);
    expect(first).toBe("token-1");
    expect(second).toEqual(["token-2", "token-2"]);
    expect(refreshes).toBe(2);
  });
});
