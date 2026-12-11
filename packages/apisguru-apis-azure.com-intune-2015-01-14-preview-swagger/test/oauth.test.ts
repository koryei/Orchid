import { beforeEach, describe, expect, test } from "bun:test";
import { ApiError, IntuneClient, type ClientOptions } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { OAuthTokenProvider, type TokenSet } from "../src/oauth";

/** A controllable OAuth refresh: every call resolves when the test releases it. */
function manualRefresh() {
  const released: ((set: TokenSet) => void)[] = [];
  let calls = 0;
  const refresh = (): Promise<TokenSet> => {
    calls += 1;
    return new Promise<TokenSet>((resolve) => {
      released.push(resolve);
    });
  };
  return {
    refresh,
    get calls(): number {
      return calls;
    },
    release(set: TokenSet): void {
      released.shift()?.(set);
    },
  };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const collection = { value: [{ id: "1", name: "first" }] };

describe("oauth: single-flight refresh", () => {
  test("concurrent getToken calls share one refresh", async () => {
    const manual = manualRefresh();
    const provider = new OAuthTokenProvider({ refresh: manual.refresh });
    const pending = Promise.all([provider.getToken(), provider.getToken(), provider.getToken()]);
    expect(manual.calls).toBe(1);
    manual.release({ accessToken: "token-a", expiresInMs: 60_000 });
    await expect(pending).resolves.toEqual(["token-a", "token-a", "token-a"]);
    expect(provider.refreshes).toBe(1);
  });

  test("a cached token is reused until it nears expiry", async () => {
    let clock = 0;
    let calls = 0;
    const provider = new OAuthTokenProvider({
      now: () => clock,
      skewMs: 1_000,
      refresh: async () => {
        calls += 1;
        return { accessToken: `token-${calls}`, expiresInMs: 10_000 };
      },
    });
    expect(await provider.getToken()).toBe("token-1");
    clock = 5_000;
    expect(await provider.getToken()).toBe("token-1");
    clock = 9_500;
    expect(await provider.getToken()).toBe("token-2");
    expect(calls).toBe(2);
  });

  test("a rejected refresh clears the slot so the next caller retries", async () => {
    let attempt = 0;
    const provider = new OAuthTokenProvider({
      refresh: async () => {
        attempt += 1;
        if (attempt === 1) {
          throw new Error("identity provider unavailable");
        }
        return { accessToken: "token-recovered", expiresInMs: 60_000 };
      },
    });
    const settled = await Promise.allSettled([provider.getToken(), provider.getToken()]);
    expect(settled.every((entry) => entry.status === "rejected")).toBe(true);
    await expect(provider.getToken()).resolves.toBe("token-recovered");
    expect(provider.refreshes).toBe(2);
  });

  test("invalidate forces a refresh on the next call", async () => {
    let calls = 0;
    const provider = new OAuthTokenProvider({
      refresh: async () => {
        calls += 1;
        return { accessToken: `token-${calls}`, expiresInMs: 60_000 };
      },
    });
    const token = await provider.getToken();
    provider.invalidate("other-token");
    await expect(provider.getToken()).resolves.toBe(token);
    provider.invalidate(token);
    await expect(provider.getToken()).resolves.toBe("token-2");
  });

  test("a refresh that never settles is bounded by refreshTimeoutMs", async () => {
    const provider = new OAuthTokenProvider({
      refreshTimeoutMs: 20,
      refresh: () => new Promise<TokenSet>(() => undefined),
    });
    await expect(provider.getToken()).rejects.toThrow("OAuth token refresh timed out");
  });
});

describe("oauth: client integration", () => {
  let auths: (string | null)[] = [];
  let handler: (call: number) => Response = () => json(collection);

  const client = (options: ClientOptions): IntuneClient =>
    new IntuneClient({
      baseUrl: "https://intune.example",
      baseDelayMs: 1,
      fetch: async (_input, init) => {
        auths.push(new Headers(init?.headers).get("Authorization"));
        return handler(auths.length);
      },
      ...options,
    });

  beforeEach(() => {
    auths = [];
    handler = () => json(collection);
  });

  test("every attempt carries the bearer token", async () => {
    handler = (call) => (call === 1 ? json({ message: "slow" }, 429, { "Retry-After": "0" }) : json(collection));
    const provider = new OAuthTokenProvider({ refresh: async () => ({ accessToken: "token-x", expiresInMs: 60_000 }) });
    await client({ tokenProvider: provider, maxRetries: 1 }).getLocations();
    expect(auths).toEqual(["Bearer token-x", "Bearer token-x"]);
    expect(provider.refreshes).toBe(1);
  });

  test("a 401 invalidates the token and the next call refreshes once", async () => {
    let served = 0;
    handler = () => {
      served += 1;
      return served === 1 ? json({ code: "Unauthorized", message: "expired" }, 401) : json(collection);
    };
    let calls = 0;
    const provider = new OAuthTokenProvider({
      refresh: async () => {
        calls += 1;
        return { accessToken: `token-${calls}`, expiresInMs: 60_000 };
      },
    });
    const instance = client({ tokenProvider: provider, maxRetries: 0 });
    await expect(instance.getLocations()).rejects.toThrow("HTTP 401");
    await expect(instance.getLocations()).resolves.toEqual(collection);
    expect(calls).toBe(2);
    expect(auths).toEqual(["Bearer token-1", "Bearer token-2"]);
  });

  test("a burst of requests performs exactly one refresh", async () => {
    let calls = 0;
    const provider = new OAuthTokenProvider({
      refresh: async () => {
        calls += 1;
        await new Promise<void>((resolve) => setTimeout(resolve, 5));
        return { accessToken: "token-shared", expiresInMs: 60_000 };
      },
    });
    const instance = client({ tokenProvider: provider });
    await Promise.all([
      instance.getLocations(),
      instance.getApps("tenant"),
      instance.iosGetPolicies("tenant"),
      instance.getUserDevices("tenant", "user"),
    ]);
    expect(calls).toBe(1);
    expect(auths.every((value) => value === "Bearer token-shared")).toBe(true);
  });

  test("without a token provider no Authorization header is sent", async () => {
    await client({}).getLocations();
    expect(auths).toEqual([null]);
  });

  test("MCP tool results surface 429 exhaustion as an error result", async () => {
    handler = () => json({ code: "TooManyRequests", message: "quota" }, 429, { "Retry-After": "0" });
    const server = createMcpServer(client({ maxRetries: 0 }));
    const result = await server.callTool("get_locations", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("MCP tool error text never leaks the bearer token", async () => {
    const secret = "s".repeat(48);
    handler = (call) => (call === 1 ? json({ code: "Unauthorized", message: `bad ${secret}` }, 401) : json(collection));
    const provider = new OAuthTokenProvider({ refresh: async () => ({ accessToken: secret, expiresInMs: 60_000 }) });
    const server = createMcpServer(client({ tokenProvider: provider, maxRetries: 0 }));
    const result = await server.callTool("get_locations", {});
    expect(result.isError).toBe(true);
    expect((result.content[0]?.text ?? "").includes(secret)).toBe(false);
  });

  test("ApiError body is preserved for a chaos 503", async () => {
    handler = () => json({ code: "Unavailable", message: "down" }, 503);
    const error = await client({ maxRetries: 1 }).getLocations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable", message: "down" });
    }
    expect(auths).toHaveLength(2);
  });
});
