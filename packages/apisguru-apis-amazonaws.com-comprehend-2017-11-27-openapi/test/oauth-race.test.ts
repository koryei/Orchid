/**
 * OAuth refresh race tests: concurrent callers must share a single in-flight
 * token refresh, never send a stale token, and never leak a token into an
 * error message when the refresh or the request fails.
 */
import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { ComprehendClient } from "../src/client";
import { callTool } from "../src/mcp";
import {
  type ChaosServer,
  SingleFlightToken,
  jsonResponse,
  startChaosServer,
  tokenFetch,
} from "./chaos-harness";

const server: ChaosServer = startChaosServer();

afterAll(() => {
  server.stop();
});

beforeEach(() => {
  server.reset();
});

function client(provider: SingleFlightToken, maxRetries = 0): ComprehendClient {
  return new ComprehendClient({
    baseUrl: server.baseUrl,
    maxRetries,
    fetch: tokenFetch(provider),
  });
}

function sentTokens(operation: string): string[] {
  return server
    .requests(operation)
    .map((request) => request.headers.get("x-session-token") ?? "");
}

describe("oauth refresh race", () => {
  test("ten concurrent calls trigger exactly one refresh", async () => {
    const provider = new SingleFlightToken("token-0");
    provider.expire();
    const sdk = client(provider);

    await Promise.all(
      Array.from({ length: 10 }, (_unused, index) =>
        sdk.detectSentiment({ Text: `doc-${String(index)}`, LanguageCode: "en" })
      )
    );

    expect(provider.refreshes).toBe(1);
    expect(new Set(sentTokens("DetectSentiment"))).toEqual(new Set(["token-1"]));
    expect(sentTokens("DetectSentiment")).toHaveLength(10);
  });

  test("no caller ever sends the expired token", async () => {
    const provider = new SingleFlightToken("token-0");
    provider.expire();
    const sdk = client(provider);

    await Promise.all([
      sdk.detectEntities({ Text: "a", LanguageCode: "en" }),
      sdk.detectEntities({ Text: "b", LanguageCode: "en" }),
      sdk.detectEntities({ Text: "c", LanguageCode: "en" }),
    ]);

    expect(sentTokens("DetectEntities")).not.toContain("token-0");
  });

  test("a second wave reuses the cached token without refreshing", async () => {
    const provider = new SingleFlightToken("token-0");
    provider.expire();
    const sdk = client(provider);

    await sdk.detectSentiment({ Text: "a", LanguageCode: "en" });
    await sdk.detectSentiment({ Text: "b", LanguageCode: "en" });

    expect(provider.refreshes).toBe(1);
  });

  test("a refresh after expiry rotates the token once for the whole wave", async () => {
    const provider = new SingleFlightToken("token-0");
    const sdk = client(provider);

    await sdk.detectSentiment({ Text: "a", LanguageCode: "en" });
    expect(provider.refreshes).toBe(1);
    provider.expire();
    await Promise.all([
      sdk.detectSentiment({ Text: "b", LanguageCode: "en" }),
      sdk.detectSentiment({ Text: "c", LanguageCode: "en" }),
    ]);

    expect(provider.refreshes).toBe(2);
    const tokens = sentTokens("DetectSentiment");
    expect(tokens[0]).toBe("token-1");
    expect(new Set(tokens.slice(1))).toEqual(new Set(["token-2"]));
  });

  test("a failed refresh rejects every joined caller and leaves no stuck lock", async () => {
    const provider = new SingleFlightToken("token-0");
    provider.expire();
    provider.failOnce();
    const sdk = client(provider);

    const results = await Promise.allSettled([
      sdk.detectSentiment({ Text: "a", LanguageCode: "en" }),
      sdk.detectSentiment({ Text: "b", LanguageCode: "en" }),
    ]);

    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
    expect(server.hits("DetectSentiment")).toBe(0);

    const recovered = await sdk.detectSentiment({ Text: "c", LanguageCode: "en" });
    expect(recovered).toBeDefined();
    expect(server.hits("DetectSentiment")).toBe(1);
  });

  test("a retry after a 429 reuses the same refreshed token", async () => {
    const provider = new SingleFlightToken("token-0");
    provider.expire();
    server.script(
      "DetectSentiment",
      new Response("throttled", { status: 429, headers: { "Retry-After": "0.01" } }),
      jsonResponse({ Sentiment: "NEUTRAL" })
    );

    await client(provider, 1).detectSentiment({ Text: "a", LanguageCode: "en" });

    expect(provider.refreshes).toBe(1);
    expect(sentTokens("DetectSentiment")).toEqual(["token-1", "token-1"]);
  });

  test("a token is never echoed by a failing request", async () => {
    const provider = new SingleFlightToken("token-0");
    provider.expire();
    server.script(
      "DetectSentiment",
      jsonResponse(
        { __type: "UnrecognizedClientException", sessionToken: "leaked-token", message: "expired" },
        403
      )
    );
    let caught: unknown;
    try {
      await client(provider).detectSentiment({ Text: "a", LanguageCode: "en" });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Error);
    const body = (caught as { body?: Record<string, unknown> }).body ?? {};
    expect(body.sessionToken).toBe("[REDACTED]");
    expect(`${(caught as Error).message} ${JSON.stringify(body)}`).not.toContain("leaked-token");
    expect(sentTokens("DetectSentiment")).toEqual(["token-1"]);
  });

  test("concurrent MCP tool calls share one refresh", async () => {
    const provider = new SingleFlightToken("token-0");
    provider.expire();
    const sdk = client(provider);

    await Promise.all([
      callTool("DetectSentiment", { Text: "a", LanguageCode: "en" }, sdk),
      callTool("DetectSentiment", { Text: "b", LanguageCode: "en" }, sdk),
      callTool("DetectEntities", { Text: "c", LanguageCode: "en" }, sdk),
    ]);

    expect(provider.refreshes).toBe(1);
    expect(new Set([...sentTokens("DetectSentiment"), ...sentTokens("DetectEntities")])).toEqual(
      new Set(["token-1"])
    );
  });

  test("a refresh does not split the token across a retried request", async () => {
    const provider = new SingleFlightToken("token-0");
    provider.expire();
    const sdk = client(provider, 1);
    server.script(
      "DetectSentiment",
      new Response("busy", { status: 503 }),
      jsonResponse({ Sentiment: "NEUTRAL" })
    );

    await sdk.detectSentiment({ Text: "a", LanguageCode: "en" });

    expect(provider.refreshes).toBe(1);
    expect(new Set(sentTokens("DetectSentiment")).size).toBe(1);
  });
});
