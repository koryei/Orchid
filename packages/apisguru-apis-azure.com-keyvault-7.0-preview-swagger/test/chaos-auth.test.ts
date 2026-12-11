import { describe, expect, test } from "bun:test";
import { KeyVaultClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import { errorBody, listBody, withChaosServer } from "./chaos-server";

/** A provider that counts refreshes and can be told to fail or be slow. */
function countingProvider(delayMs = 5): { provider: () => Promise<string>; count: () => number } {
  let refreshes = 0;
  return {
    provider: async () => {
      refreshes += 1;
      const issued = refreshes;
      await new Promise((resolve) => {
        setTimeout(resolve, delayMs);
      });
      return `tok-${issued}`;
    },
    count: () => refreshes,
  };
}

describe("OAuth refresh race", () => {
  test("concurrent requests share exactly one in-flight refresh", async () => {
    await withChaosServer([{ status: 200, body: listBody("k") }], async (server) => {
      const tokens = countingProvider();
      const client = new KeyVaultClient({ baseUrl: server.url, tokenProvider: tokens.provider });
      await Promise.all([client.getKeys(), client.getSecrets(), client.getCertificates(), client.getKeys()]);
      expect(tokens.count()).toBe(1);
      expect(server.requests).toHaveLength(4);
      for (const request of server.requests) {
        expect(request.headers.get("Authorization")).toBe("Bearer tok-1");
      }
    });
  });

  test("a failed refresh is not cached and the next call retries it", async () => {
    let attempts = 0;
    const client = new KeyVaultClient({
      baseUrl: "https://vault.test",
      fetch: () => Promise.resolve(new Response(listBody("k"), { status: 200 })),
      tokenProvider: () => {
        attempts += 1;
        return attempts === 1 ? Promise.reject(new Error("refresh failed")) : Promise.resolve("tok-ok");
      },
    });
    await expect(client.getKeys()).rejects.toThrow("refresh failed");
    await expect(client.getKeys()).resolves.toEqual({ value: [{ id: "k" }] });
    expect(attempts).toBe(2);
    expect(await client.getToken()).toBe("tok-ok");
  });

  test("concurrent callers all observe one refresh failure", async () => {
    let attempts = 0;
    let fetchCalls = 0;
    const fetchImpl: FetchLike = () => {
      fetchCalls += 1;
      return Promise.resolve(new Response(listBody("k"), { status: 200 }));
    };
    const client = new KeyVaultClient({
      baseUrl: "https://vault.test",
      fetch: fetchImpl,
      tokenProvider: async () => {
        attempts += 1;
        await new Promise((resolve) => {
          setTimeout(resolve, 5);
        });
        throw new Error("idp down");
      },
    });
    const results = await Promise.allSettled([client.getKeys(), client.getKeys(), client.getKeys()]);
    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
    expect(attempts).toBe(1);
    expect(fetchCalls).toBe(0);
  });

  test("a 401 invalidates the token and the next call refreshes once", async () => {
    await withChaosServer(
      [{ status: 401, body: errorBody("expired") }, { status: 200, body: listBody("k") }],
      async (server) => {
        const tokens = countingProvider(1);
        const client = new KeyVaultClient({ baseUrl: server.url, tokenProvider: tokens.provider, maxRetries: 0 });
        await expect(client.getKeys()).rejects.toThrow("HTTP 401");
        await expect(client.getKeys()).resolves.toEqual({ value: [{ id: "k" }] });
        expect(tokens.count()).toBe(2);
        expect(server.requests[0]?.headers.get("Authorization")).toBe("Bearer tok-1");
        expect(server.requests[1]?.headers.get("Authorization")).toBe("Bearer tok-2");
      }
    );
  });

  test("a burst of 401s does not stampede the identity provider", async () => {
    await withChaosServer(
      (index) => (index < 3 ? { status: 401, body: errorBody("expired") } : { status: 200, body: listBody("k") }),
      async (server) => {
        const tokens = countingProvider(5);
        const client = new KeyVaultClient({ baseUrl: server.url, tokenProvider: tokens.provider, maxRetries: 0 });
        const settled = await Promise.allSettled([client.getKeys(), client.getSecrets(), client.getCertificates()]);
        expect(settled.every((entry) => entry.status === "rejected")).toBe(true);
        expect(tokens.count()).toBe(1);
        await client.getKeys();
        expect(tokens.count()).toBe(2);
        expect(server.requests).toHaveLength(4);
      }
    );
  });

  test("invalidateToken during an in-flight refresh does not start a second one", async () => {
    const tokens = countingProvider(10);
    const client = new KeyVaultClient({ baseUrl: "https://vault.test", tokenProvider: tokens.provider });
    const first = client.getToken();
    client.invalidateToken();
    const second = client.getToken();
    expect(await first).toBe("tok-1");
    expect(await second).toBe("tok-1");
    expect(tokens.count()).toBe(1);
    await client.getToken();
    expect(tokens.count()).toBe(1);
  });

  test("a static token never triggers a refresh", async () => {
    const client = new KeyVaultClient({ baseUrl: "https://vault.test", token: "static" });
    expect(await client.getToken()).toBe("static");
    client.invalidateToken();
    expect(await client.getToken()).toBe("static");
  });

  test("the bearer token is never echoed in error text", async () => {
    const secret = "refresh-secret-value";
    await withChaosServer([{ status: 403, body: errorBody(`denied for ${secret}`) }], async (server) => {
      const client = new KeyVaultClient({ baseUrl: server.url, tokenProvider: () => secret, maxRetries: 0 });
      const error = await client.getKeys().then(
        () => null,
        (reason: unknown) => reason
      );
      expect(error instanceof Error).toBe(true);
      if (error instanceof Error) {
        expect(error.message).not.toContain(secret);
        expect(error.message).toContain("HTTP 403");
      }
    });
  });
});

describe("MCP under chaos", () => {
  test("tool handlers retry transient outages transparently", async () => {
    await withChaosServer([{ status: 503, body: errorBody("unavailable") }, { status: 200, body: '{"value":"v"}' }], async (server) => {
      const tools = createMcpTools(new KeyVaultClient({ baseUrl: server.url, maxRetries: 2, baseDelayMs: 1 }));
      const tool = tools.find((entry) => entry.name === "get_secret");
      if (!tool) {
        throw new Error("get_secret tool missing");
      }
      const result = await tool.handler({ "secret-name": "s1", "secret-version": "v1" });
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.text).toBe('{"value":"v"}');
      expect(server.requests).toHaveLength(2);
    });
  });

  test("tool handlers report exhausted 429s as errors", async () => {
    await withChaosServer([{ status: 429, body: errorBody("throttled"), headers: { "Retry-After": "0" } }], async (server) => {
      const throttled = createMcpServer(new KeyVaultClient({ baseUrl: server.url, maxRetries: 1, baseDelayMs: 1 }));
      const result = await throttled.callTool("get_key", { "key-name": "k", "key-version": "v" });
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text.startsWith("429:")).toBe(true);
      expect(server.requests).toHaveLength(2);
    });
  });

  test("tool handlers surface malformed JSON as errors", async () => {
    await withChaosServer([{ status: 200, body: "<<broken>>" }], async (server) => {
      const broken = createMcpServer(new KeyVaultClient({ baseUrl: server.url, maxRetries: 0 }));
      const result = await broken.callTool("get_keys", {});
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text).toContain("Malformed JSON response");
    });
  });

  test("tool input validation rejects before any network call", async () => {
    await withChaosServer([{ status: 200, body: listBody("k") }], async (server) => {
      const strict = createMcpServer(new KeyVaultClient({ baseUrl: server.url }));
      const result = await strict.callTool("get_secret", { "secret-name": "ok" });
      expect(result.isError).toBe(true);
      expect(server.requests).toHaveLength(0);
    });
  });

  test("concurrent MCP calls share one token refresh", async () => {
    await withChaosServer([{ status: 200, body: listBody("k") }], async (server) => {
      const tokens = countingProvider();
      const shared = createMcpServer(new KeyVaultClient({ baseUrl: server.url, tokenProvider: tokens.provider }));
      const results = await Promise.all([
        shared.callTool("get_keys", {}),
        shared.callTool("get_secrets", {}),
        shared.callTool("get_certificates", {}),
      ]);
      expect(results.every((entry) => entry.isError === undefined)).toBe(true);
      expect(tokens.count()).toBe(1);
    });
  });
});
