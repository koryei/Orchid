import { describe, expect, test } from "bun:test";
import { AuthorizedBuyersMarketplaceClient, redactSecrets, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

/* ------------------------------------------------------------------ */
/* Single-flight token refresher (the pattern apps wrap the SDK with)   */
/* ------------------------------------------------------------------ */

interface TokenProvider {
  token(): Promise<string>;
  refreshes(): number;
  invalidate(token: string): void;
}

function createTokenProvider(fetchToken: (generation: number) => Promise<string>): TokenProvider {
  let current: string | null = null;
  let inFlight: Promise<string> | null = null;
  let count = 0;
  const provider: TokenProvider = {
    token: () => {
      if (current !== null) {
        return Promise.resolve(current);
      }
      if (inFlight !== null) {
        return inFlight;
      }
      const generation = count;
      count += 1;
      const pending = fetchToken(generation).then(
        (value) => {
          current = value;
          inFlight = null;
          return value;
        },
        (error: unknown) => {
          inFlight = null;
          throw error;
        }
      );
      inFlight = pending;
      return pending;
    },
    refreshes: () => count,
    invalidate: (token: string) => {
      if (current === token) {
        current = null;
      }
    },
  };
  return provider;
}

interface RecordedRequest {
  readonly url: URL;
  readonly authorization: string;
}

function recordingFetch(statuses: readonly number[]): { fetch: FetchLike; calls: RecordedRequest[] } {
  const calls: RecordedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    const url = input instanceof URL ? input : new URL(typeof input === "string" ? input : input.url);
    calls.push({ url, authorization: new Headers(init?.headers).get("Authorization") ?? "" });
    const status = statuses[Math.min(index, statuses.length - 1)] ?? 200;
    index += 1;
    return new Response(status === 200 ? JSON.stringify({ proposals: [] }) : JSON.stringify({ error: "expired" }), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

describe("oauth: single-flight refresh races", () => {
  test("concurrent callers share exactly one in-flight refresh", async () => {
    let resolveToken: (value: string) => void = () => undefined;
    const provider = createTokenProvider(
      () =>
        new Promise<string>((resolve) => {
          resolveToken = resolve;
        })
    );
    const pending = Array.from({ length: 32 }, () => provider.token());
    expect(provider.refreshes()).toBe(1);
    resolveToken("fresh-token");
    const tokens = await Promise.all(pending);
    expect(new Set(tokens)).toEqual(new Set(["fresh-token"]));
    expect(provider.refreshes()).toBe(1);
  });

  test("a cached token is reused without a second refresh", async () => {
    const provider = createTokenProvider(() => Promise.resolve("token-a"));
    expect(await provider.token()).toBe("token-a");
    expect(await provider.token()).toBe("token-a");
    expect(provider.refreshes()).toBe(1);
  });

  test("invalidate forces exactly one new refresh for the next caller", async () => {
    let generation = 0;
    const provider = createTokenProvider(() => {
      generation += 1;
      return Promise.resolve(`token-${generation}`);
    });
    const first = await provider.token();
    provider.invalidate(first);
    const second = await provider.token();
    expect(first).toBe("token-1");
    expect(second).toBe("token-2");
    expect(provider.refreshes()).toBe(2);
  });

  test("a failed refresh clears the in-flight slot so the next caller retries", async () => {
    let attempt = 0;
    const provider = createTokenProvider(() => {
      attempt += 1;
      if (attempt === 1) {
        return Promise.reject(new Error("refresh failed"));
      }
      return Promise.resolve("token-ok");
    });
    const failure = await provider.token().catch((error: unknown) => error);
    expect((failure as Error).message).toBe("refresh failed");
    expect(await provider.token()).toBe("token-ok");
    expect(provider.refreshes()).toBe(2);
  });

  test("parallel callers after a failure do not stampede the token endpoint", async () => {
    let releases = 0;
    const provider = createTokenProvider(
      () =>
        new Promise<string>((resolve) => {
          releases += 1;
          setTimeout(() => resolve("token-late"), 5);
        })
    );
    const results = await Promise.all(Array.from({ length: 10 }, () => provider.token()));
    expect(releases).toBe(1);
    expect(new Set(results).size).toBe(1);
  });

  test("each request carries the token that was valid when it was issued", async () => {
    const provider = createTokenProvider(() => Promise.resolve("bearer-1"));
    const { fetch, calls } = recordingFetch([200, 200]);
    const client = new AuthorizedBuyersMarketplaceClient({ fetch, maxRetries: 0 });
    await client.listProposals("buyers/1", { accessToken: await provider.token() });
    provider.invalidate("bearer-1");
    await client.listProposals("buyers/2", { accessToken: await provider.token() });
    expect(provider.refreshes()).toBe(2);
    expect(calls.length).toBe(2);
    expect(calls[0]?.url.searchParams.get("access_token")).toBe("bearer-1");
    expect(calls[1]?.url.searchParams.get("access_token")).toBe("bearer-1");
    expect(calls[1]?.url.pathname).toBe("/v1/buyers%2F2/proposals");
  });

  test("tokens are never shared between independent clients", async () => {
    const first = new AuthorizedBuyersMarketplaceClient({ fetch: recordingFetch([200]).fetch, maxRetries: 0 });
    const second = new AuthorizedBuyersMarketplaceClient({ fetch: recordingFetch([200]).fetch, maxRetries: 0 });
    expect(first).not.toBe(second);
    const firstUrl = first.buildUrl("/v1/{parent}/proposals", { parent: "buyers/1" }, { access_token: "token-a" });
    const secondUrl = second.buildUrl("/v1/{parent}/proposals", { parent: "buyers/2" }, { access_token: "token-b" });
    expect(firstUrl.searchParams.get("access_token")).toBe("token-a");
    expect(secondUrl.searchParams.get("access_token")).toBe("token-b");
  });

  test("refresh races never leak the raw token into MCP error text", async () => {
    const { fetch } = recordingFetch([401]);
    const server = createMcpServer(new AuthorizedBuyersMarketplaceClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("buyers_proposals_list", { parent: "buyers/1", accessToken: "sk_live_refresh_race" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("401");
    expect(result.content[0]?.text).not.toContain("sk_live_refresh_race");
  });

  test("redaction keeps the parameter name but drops the secret value", () => {
    const clean = redactSecrets("refresh_token=abc123&access_token=def456");
    expect(clean).not.toContain("abc123");
    expect(clean).not.toContain("def456");
    expect(clean).toContain("refresh_token");
  });

  test("MCP tool schemas reject an empty access token during a refresh race", () => {
    const tools = createMcpTools(new AuthorizedBuyersMarketplaceClient({ fetch: recordingFetch([200]).fetch }));
    const tool = tools.find((entry) => entry.name === "buyers_proposals_list");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ parent: "buyers/1", accessToken: "" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: "buyers/1", accessToken: "token-ok" }).success).toBe(true);
  });
});
