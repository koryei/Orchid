import { afterEach, describe, expect, test } from "bun:test";
import { CloudFrontClient, type JsonObject, type TokenProvider } from "../../src/client";
import { jsonResponse, startMockServer, textResponse, type MockServer } from "./mock-server";

const servers: MockServer[] = [];

function serve(responder: Parameters<typeof startMockServer>[0]): MockServer {
  const server = startMockServer(responder);
  servers.push(server);
  return server;
}

afterEach(() => {
  while (servers.length > 0) {
    servers.pop()?.stop();
  }
});

/**
 * Token provider that counts refreshes and hands out rotating tokens.
 *
 * The refresh delay widens the race window so concurrent requests overlap
 * inside the refresh instead of finishing one after another.
 */
function rotatingProvider(refreshDelayMs = 10): {
  provider: TokenProvider;
  refreshes: () => number;
  current: () => string | undefined;
} {
  let token: string | undefined;
  let count = 0;
  return {
    provider: {
      getToken: () => token,
      refresh: async () => {
        count += 1;
        const issued = count;
        await new Promise<void>((resolve) => {
          setTimeout(resolve, refreshDelayMs);
        });
        token = `token-${String(issued)}`;
        return token;
      },
    },
    refreshes: () => count,
    current: () => token,
  };
}

describe("chaos: OAuth token refresh races", () => {
  test("a burst of eight concurrent requests triggers exactly one refresh", async () => {
    const server = serve(() => jsonResponse({ ok: true }));
    const { provider, refreshes } = rotatingProvider();
    const client = new CloudFrontClient({ baseUrl: server.url, tokenProvider: provider });

    await Promise.all(
      Array.from({ length: 8 }, (_unused, index) =>
        client.getDistribution({ Id: `D${String(index)}` })
      )
    );

    expect(refreshes()).toBe(1);
    expect(server.requests).toHaveLength(8);
    for (const request of server.requests) {
      expect(request.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });

  test("cached tokens are reused without refreshing again", async () => {
    const server = serve(() => jsonResponse({ ok: true }));
    const { provider, refreshes } = rotatingProvider(0);
    const client = new CloudFrontClient({ baseUrl: server.url, tokenProvider: provider });

    await client.getDistribution({ Id: "A" });
    await client.getDistribution({ Id: "B" });
    await client.getDistribution({ Id: "C" });

    expect(refreshes()).toBe(1);
  });

  test("a later burst after expiry refreshes exactly once more", async () => {
    const server = serve(() => jsonResponse({ ok: true }));
    const { provider, refreshes } = rotatingProvider(5);
    const client = new CloudFrontClient({ baseUrl: server.url, tokenProvider: provider });

    await Promise.all([client.getDistribution({ Id: "A" }), client.getDistribution({ Id: "B" })]);
    expect(refreshes()).toBe(1);

    await Promise.all([client.getDistribution({ Id: "C" }), client.getDistribution({ Id: "D" })]);
    expect(refreshes()).toBe(1);
  });

  test("a failed refresh is not cached and the next request retries it", async () => {
    const server = serve(() => jsonResponse({ ok: true }));
    let attempts = 0;
    let token: string | undefined;
    const provider: TokenProvider = {
      getToken: () => token,
      refresh: async () => {
        attempts += 1;
        if (attempts === 1) throw new Error("refresh endpoint unavailable");
        token = "recovered";
        return token;
      },
    };
    const client = new CloudFrontClient({
      baseUrl: server.url,
      tokenProvider: provider,
      maxRetries: 0,
    });

    await expect(client.getDistribution({ Id: "A" })).rejects.toThrow();
    await client.getDistribution({ Id: "B" });

    expect(attempts).toBe(2);
    expect(server.requests).toHaveLength(1);
    expect(server.requests[0]?.headers.get("Authorization")).toBe("Bearer recovered");
  });

  test("concurrent requests all fail when the shared refresh rejects", async () => {
    const server = serve(() => jsonResponse({ ok: true }));
    let attempts = 0;
    const provider: TokenProvider = {
      getToken: () => undefined,
      refresh: async () => {
        attempts += 1;
        await new Promise<void>((resolve) => {
          setTimeout(resolve, 5);
        });
        throw new Error("denied");
      },
    };
    const client = new CloudFrontClient({
      baseUrl: server.url,
      tokenProvider: provider,
      maxRetries: 0,
    });

    const results = await Promise.allSettled([
      client.getDistribution({ Id: "A" }),
      client.getDistribution({ Id: "B" }),
      client.getDistribution({ Id: "C" }),
    ]);

    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
    expect(attempts).toBe(1);
    expect(server.requests).toHaveLength(0);
  });

  test("an empty token fails closed without touching the network", async () => {
    const server = serve(() => jsonResponse({ ok: true }));
    const client = new CloudFrontClient({
      baseUrl: server.url,
      tokenProvider: { getToken: () => undefined, refresh: async () => "" },
      maxRetries: 0,
    });

    await expect(client.getDistribution({ Id: "A" })).rejects.toThrow(/empty token/);
    expect(server.requests).toHaveLength(0);
  });

  test("a 401 is surfaced with the operation id and the token that was sent", async () => {
    const server = serve((request) =>
      textResponse(`unauthorized for ${request.headers.get("Authorization") ?? "none"}`, 401)
    );
    const client = new CloudFrontClient({
      baseUrl: server.url,
      tokenProvider: { getToken: () => "stale", refresh: async () => "fresh" },
      maxRetries: 3,
    });

    let caught: unknown;
    try {
      await client.getDistribution({ Id: "A" });
    } catch (error) {
      caught = error;
    }

    expect((caught as { status?: number }).status).toBe(401);
    expect((caught as Error).message).toContain("GetDistribution2019_03_26");
    expect(server.requests).toHaveLength(1);
    expect(server.requests[0]?.headers.get("Authorization")).toBe("Bearer stale");
  });

  test("a 401 without a token provider is not retried", async () => {
    const server = serve(() => textResponse("unauthorized", 401));
    const client = new CloudFrontClient({ baseUrl: server.url, maxRetries: 3 });

    await expect(client.getDistribution({ Id: "A" })).rejects.toThrow(/HTTP 401/);
    expect(server.requests).toHaveLength(1);
  });

  test("concurrent clients keep their refreshes isolated", async () => {
    const server = serve(() => jsonResponse({ ok: true }));
    const first = rotatingProvider(5);
    const second = rotatingProvider(5);
    const clientA = new CloudFrontClient({ baseUrl: server.url, tokenProvider: first.provider });
    const clientB = new CloudFrontClient({ baseUrl: server.url, tokenProvider: second.provider });

    await Promise.all([clientA.getDistribution({ Id: "A" }), clientB.getDistribution({ Id: "B" })]);

    expect(first.refreshes()).toBe(1);
    expect(second.refreshes()).toBe(1);
    expect(server.requests).toHaveLength(2);
  });

  test("the bearer token is refreshed only once even during a retried 503", async () => {
    const server = serve((_request, index) =>
      index === 0 ? textResponse("unavailable", 503) : jsonResponse({ ok: true })
    );
    const { provider, refreshes } = rotatingProvider(5);
    const client = new CloudFrontClient({ baseUrl: server.url, tokenProvider: provider });

    await client.getDistribution({ Id: "A" });

    expect(refreshes()).toBe(1);
    expect(server.requests).toHaveLength(2);
    for (const request of server.requests) {
      expect(request.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });

  test("MCP tools inherit the single-flight refresh through the shared client", async () => {
    const server = serve(() => jsonResponse({ Distribution: { Id: "D1" } }));
    const { provider, refreshes } = rotatingProvider(5);
    const client = new CloudFrontClient({ baseUrl: server.url, tokenProvider: provider });
    const { callTool } = await import("../../src/mcp");

    await Promise.all([
      callTool("GetDistribution2019_03_26", { Id: "D1" }, client),
      callTool("GetDistribution2019_03_26", { Id: "D2" }, client),
      callTool("ListDistributions2019_03_26", {}, client),
    ]);

    expect(refreshes()).toBe(1);
    expect(server.requests).toHaveLength(3);
    expect(((await client.getDistribution({ Id: "D1" })) as JsonObject).Distribution).toBeDefined();
  });
});
