import { describe, expect, test } from "bun:test";
import { OAuthTokenProvider, staticTokenProvider } from "../src/auth";
import { ApiError, OAuthClient, OrchidClient, type ClientOptions } from "../src/client";
import { json, startMockServer, wait, type MockServer } from "./helpers/mock-server";

const PARENT = "projects/p1/locations/us-central1";

async function serve(handler: Parameters<typeof startMockServer>[0]): Promise<MockServer> {
  return startMockServer(handler);
}

function clientFor(server: MockServer, overrides: Partial<ClientOptions> = {}): OrchidClient {
  return new OrchidClient({ baseUrl: server.url, baseDelayMs: 1, maxRetries: 0, timeoutMs: 2_000, ...overrides });
}

function countingProvider(): { provider: OAuthTokenProvider; calls: () => number } {
  let calls = 0;
  const provider = new OAuthTokenProvider({
    refresh: async () => {
      calls += 1;
      const issued = calls;
      await wait(20);
      return `token-${issued}`;
    },
    expiresInMs: 60_000,
  });
  return { provider, calls: () => calls };
}

describe("single-flight OAuth refresh", () => {
  test("concurrent getToken callers share one refresh", async () => {
    const { provider, calls } = countingProvider();
    const tokens = await Promise.all([provider.getToken(), provider.getToken(), provider.getToken(), provider.getToken()]);
    expect(tokens).toEqual(["token-1", "token-1", "token-1", "token-1"]);
    expect(calls()).toBe(1);
    expect(provider.refreshCount).toBe(1);
  });

  test("a cached token is reused until it expires", async () => {
    let clock = 0;
    const provider = new OAuthTokenProvider({
      refresh: async () => `t-${clock}`,
      expiresInMs: 100,
      now: () => clock,
    });
    expect(await provider.getToken()).toBe("t-0");
    clock = 50;
    expect(await provider.getToken()).toBe("t-0");
    clock = 150;
    expect(await provider.getToken()).toBe("t-150");
    expect(provider.refreshCount).toBe(2);
  });

  test("invalidate forces the next call to refresh", async () => {
    const { provider, calls } = countingProvider();
    await provider.getToken();
    provider.invalidate();
    await provider.getToken();
    expect(calls()).toBe(2);
  });

  test("a failed refresh is not cached and is retried", async () => {
    let attempts = 0;
    const provider = new OAuthTokenProvider({
      refresh: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "token-ok";
      },
    });
    await expect(provider.getToken()).rejects.toThrow("refresh failed");
    expect(await provider.getToken()).toBe("token-ok");
    expect(attempts).toBe(2);
  });

  test("a burst of real requests mints exactly one token", async () => {
    const server = await serve(() => json({ locations: [] }));
    try {
      const { provider, calls } = countingProvider();
      const client = new OAuthClient({ auth: provider, baseUrl: server.url, maxRetries: 0 });
      await Promise.all(Array.from({ length: 6 }, () => client.listLocations(PARENT)));
      expect(calls()).toBe(1);
      expect(server.requests).toHaveLength(6);
      for (const request of server.requests) {
        expect(request.headers.get("Authorization")).toBe("Bearer token-1");
      }
    } finally {
      await server.stop();
    }
  });
});

describe("OAuth 401 refresh race", () => {
  test("a single 401 triggers exactly one refresh and one replay", async () => {
    const server = await serve((request) =>
      request.headers.get("Authorization") === "Bearer token-2" ? json({ locations: [] }) : json({}, 401)
    );
    try {
      const { provider, calls } = countingProvider();
      const client = new OAuthClient({ auth: provider, baseUrl: server.url, maxRetries: 0 });
      await expect(client.listLocations(PARENT)).resolves.toEqual({ locations: [] });
      expect(calls()).toBe(2);
      expect(server.requests).toHaveLength(2);
      expect(server.requests[1]?.headers.get("Authorization")).toBe("Bearer token-2");
    } finally {
      await server.stop();
    }
  });

  test("concurrent 401s do not stampede the refresh endpoint", async () => {
    const server = await serve((request) =>
      request.headers.get("Authorization") === "Bearer token-2"
        ? json({ locations: [] })
        : json({ error: { message: "expired" } }, 401)
    );
    try {
      const { provider, calls } = countingProvider();
      const client = new OAuthClient({ auth: provider, baseUrl: server.url, maxRetries: 0 });
      const results = await Promise.all(Array.from({ length: 5 }, () => client.listLocations(PARENT)));
      expect(results).toHaveLength(5);
      expect(calls()).toBe(2);
      expect(server.requests).toHaveLength(10);
    } finally {
      await server.stop();
    }
  });

  test("a persistent 401 is replayed once and then surfaces the ApiError", async () => {
    const server = await serve(() => json({ error: { message: "denied" } }, 401));
    try {
      const { provider } = countingProvider();
      const client = new OAuthClient({ auth: provider, baseUrl: server.url, maxRetries: 0 });
      const error = await client.listLocations(PARENT).catch((err: unknown) => err);
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.status).toBe(401);
      }
      expect(server.requests).toHaveLength(2);
    } finally {
      await server.stop();
    }
  });

  test("a 403 is not treated as an auth failure", async () => {
    const server = await serve(() => json({ error: { message: "forbidden" } }, 403));
    try {
      const { provider, calls } = countingProvider();
      const client = new OAuthClient({ auth: provider, baseUrl: server.url, maxRetries: 0 });
      await expect(client.listLocations(PARENT)).rejects.toThrow("HTTP 403");
      expect(calls()).toBe(1);
      expect(server.requests).toHaveLength(1);
    } finally {
      await server.stop();
    }
  });

  test("a static token source keeps the plain bearer behaviour", async () => {
    const server = await serve(() => json({}));
    try {
      const client = new OAuthClient({ auth: staticTokenProvider("static-token"), baseUrl: server.url });
      await client.listLocations(PARENT);
      expect(server.requests[0]?.headers.get("Authorization")).toBe("Bearer static-token");
    } finally {
      await server.stop();
    }
  });

  test("a CRLF-bearing refreshed token is rejected, not injected", async () => {
    const server = await serve(() => json({}));
    try {
      const auth = new OAuthTokenProvider({ refresh: async () => "evil\r\nX-Injected: 1" });
      const client = new OAuthClient({ auth, baseUrl: server.url, maxRetries: 0 });
      await expect(client.listLocations(PARENT)).rejects.toThrow("Invalid CRLF sequence");
      expect(server.requests).toHaveLength(0);
    } finally {
      await server.stop();
    }
  });

  test("the OAuth client still retries transient 503s", async () => {
    const server = await serve((_request, index) => (index === 1 ? json({}, 503) : json({ locations: [] })));
    try {
      const { provider, calls } = countingProvider();
      const client = new OAuthClient({ auth: provider, baseUrl: server.url, maxRetries: 1, baseDelayMs: 1 });
      await expect(client.listLocations(PARENT)).resolves.toEqual({ locations: [] });
      expect(calls()).toBe(1);
      expect(server.requests).toHaveLength(2);
    } finally {
      await server.stop();
    }
  });

  test("a plain client without a token source sends no Authorization header", async () => {
    const server = await serve(() => json({}));
    try {
      await clientFor(server).listLocations(PARENT);
      expect(server.requests[0]?.headers.get("Authorization")).toBeNull();
    } finally {
      await server.stop();
    }
  });
});
