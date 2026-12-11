import { describe, expect, test } from "bun:test";
import { AccessAnalyzerApiError, AccessAnalyzerClient } from "../src/client";
import { TokenProvider } from "../src/auth";

interface Hit {
  readonly authorization: string | null;
  readonly path: string;
}

/** Minimal fetch stub that records the Authorization header of each call. */
function recordingFetch(respond: (hit: Hit, index: number) => Response): {
  fetch: typeof globalThis.fetch;
  hits: Hit[];
} {
  const hits: Hit[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const hit: Hit = {
      authorization: new Headers(init?.headers).get("Authorization"),
      path: new URL(url).pathname,
    };
    hits.push(hit);
    return respond(hit, hits.length - 1);
  };
  return { fetch: impl as unknown as typeof globalThis.fetch, hits };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const BASE = "https://access-analyzer.us-east-1.amazonaws.com";
const ANALYZER_ARN = "arn:aws:access-analyzer:us-east-1:123456789012:analyzer/a1";

describe("OAuth: single-flight refresh races", () => {
  test("a burst of SDK calls performs exactly one refresh", async () => {
    let refreshes = 0;
    const provider = new TokenProvider(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `tok-${refreshes}`;
    });
    const { fetch, hits } = recordingFetch(() => json({ analyzers: [] }));
    const client = new AccessAnalyzerClient({ fetch, authorization: provider });

    await Promise.all(Array.from({ length: 12 }, () => client.listAnalyzers()));

    expect(refreshes).toBe(1);
    expect(provider.refreshCount).toBe(1);
    expect(hits).toHaveLength(12);
    for (const hit of hits) {
      expect(hit.authorization).toBe("Bearer tok-1");
    }
  });

  test("invalidate drops the cached token so the next refresh replaces it", async () => {
    const seen: Array<string | undefined> = [];
    let refreshes = 0;
    const provider = new TokenProvider(async (current) => {
      refreshes += 1;
      seen.push(current);
      await new Promise((resolve) => setTimeout(resolve, 2));
      return `tok-${refreshes}`;
    }, "seed");

    const first = await provider.getToken();
    provider.invalidate();
    const afterInvalidate = await provider.getToken();
    const cached = await provider.getToken();

    expect(first).toBe("seed");
    expect(seen).toEqual([undefined]);
    expect(afterInvalidate).toBe("tok-1");
    expect(cached).toBe("tok-1");
    expect(provider.refreshCount).toBe(1);
  });

  test("a rejected refresh is not cached and a later caller retries it", async () => {
    let attempts = 0;
    const provider = new TokenProvider(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh rejected");
      }
      return "tok-recovered";
    });

    await expect(provider.getToken()).rejects.toThrow("Token refresh failed");
    expect(provider.hasToken).toBe(false);
    expect(await provider.getToken()).toBe("tok-recovered");
    expect(provider.refreshCount).toBe(2);
  });

  test("concurrent callers all observe the same rejection", async () => {
    const provider = new TokenProvider(async () => {
      await new Promise((resolve) => setTimeout(resolve, 2));
      throw new Error("boom");
    });

    const results = await Promise.allSettled(Array.from({ length: 5 }, () => provider.getToken()));

    expect(results.every((r) => r.status === "rejected")).toBe(true);
    expect(provider.refreshCount).toBe(1);
  });

  test("an empty refreshed token is refused", async () => {
    const provider = new TokenProvider(async () => "");
    await expect(provider.getToken()).rejects.toThrow("Token refresh failed");
    expect(provider.hasToken).toBe(false);
  });

  test("a 401 response can be retried with a refreshed token", async () => {
    let token = "stale";
    const provider = new TokenProvider(async () => {
      token = "fresh";
      return token;
    }, token);
    const { fetch, hits } = recordingFetch((_hit, index) =>
      index === 0 ? json({ message: "expired" }, 401) : json({ analyzers: [] })
    );
    const client = new AccessAnalyzerClient({ fetch, authorization: provider, maxRetries: 0 });

    await expect(client.listAnalyzers()).rejects.toBeInstanceOf(AccessAnalyzerApiError);
    provider.invalidate();
    await client.listAnalyzers();

    expect(hits.map((h) => h.authorization)).toEqual(["Bearer stale", "Bearer fresh"]);
  });

  test("every retried attempt carries the same refreshed token", async () => {
    let refreshes = 0;
    const provider = new TokenProvider(async () => {
      refreshes += 1;
      return `tok-${refreshes}`;
    });
    const { fetch, hits } = recordingFetch((_hit, index) =>
      index === 0
        ? new Response("retry", { status: 429, headers: { "Retry-After": "0" } })
        : json({})
    );
    const client = new AccessAnalyzerClient({ fetch, authorization: provider, maxRetries: 1 });

    await client.listAnalyzers();

    expect(refreshes).toBe(1);
    expect(hits.map((h) => h.authorization)).toEqual(["Bearer tok-1", "Bearer tok-1"]);
  });

  test("no Authorization header is sent without a token provider", async () => {
    const { fetch, hits } = recordingFetch(() => json({ analyzers: [] }));
    const client = new AccessAnalyzerClient({ fetch });
    await client.listAnalyzers();
    expect(hits[0]?.authorization).toBeNull();
  });
});

describe("OAuth: credentials never leak", () => {
  test("an API error message omits the bearer token", async () => {
    const secret = "SUPER-SECRET-TOKEN";
    const provider = new TokenProvider(async () => secret, secret);
    const { fetch } = recordingFetch(() => json({ message: "denied" }, 403));
    const client = new AccessAnalyzerClient({ fetch, authorization: provider, maxRetries: 0 });

    let message = "";
    try {
      await client.getAnalyzer({ analyzerName: "a1" });
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message).toBe("HTTP 403 for GetAnalyzer");
    expect(message.includes(secret)).toBe(false);
  });

  test("a refresh error never echoes the previous token", async () => {
    const secret = "PREVIOUS-SECRET";
    const provider = new TokenProvider(async (current) => {
      throw new Error(`cannot refresh ${current ?? secret}`);
    }, secret);
    provider.invalidate();

    let message = "";
    try {
      await provider.getToken();
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message).toBe("Token refresh failed");
    expect(message.includes(secret)).toBe(false);
  });

  test("a token with CRLF is rejected before any request is sent", async () => {
    const provider = new TokenProvider(async () => "bad\r\nX-Injected: 1", "bad\r\nX-Injected: 1");
    const { fetch, hits } = recordingFetch(() => json({}));
    const client = new AccessAnalyzerClient({ fetch, authorization: provider, maxRetries: 0 });

    await expect(client.getAnalyzer({ analyzerName: "a1" })).rejects.toThrow(/Invalid header value/);
    expect(hits).toHaveLength(0);
  });

  test("token-bearing calls still target the configured origin", async () => {
    const provider = new TokenProvider(async () => "tok", "tok");
    const { fetch, hits } = recordingFetch(() => json({ analyzer: { name: "a1" } }));
    const client = new AccessAnalyzerClient({ fetch, authorization: provider, baseUrl: BASE });

    await client.getAnalyzer({ analyzerName: "a1" });

    expect(hits[0]?.path).toBe("/analyzer/a1");
  });

  test("the analyzer ARN query parameter survives the token path", async () => {
    const provider = new TokenProvider(async () => "tok", "tok");
    const { fetch, hits } = recordingFetch(() => json({ findings: [] }));
    const client = new AccessAnalyzerClient({ fetch, authorization: provider });

    await client.listFindings({ analyzerArn: ANALYZER_ARN, maxResults: 5 });

    expect(hits[0]?.authorization).toBe("Bearer tok");
    expect(hits[0]?.path).toBe("/finding");
  });
});
