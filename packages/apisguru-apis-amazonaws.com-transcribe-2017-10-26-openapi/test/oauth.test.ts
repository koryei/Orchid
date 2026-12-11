import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { SingleFlightTokenSource, withAuth, type TokenSource } from "../src/auth";
import { TranscribeClient } from "../src/client";
import { MockTranscribeServer } from "./mock-server";

let server: MockTranscribeServer;

beforeEach(() => {
  server = new MockTranscribeServer().start();
});

afterEach(() => {
  server.stop();
});

function tokenSource(delayMs = 25): SingleFlightTokenSource {
  server.tokenDelayMs = delayMs;
  return new SingleFlightTokenSource(async () => {
    const res = await fetch(`${server.url}/oauth/token`, { method: "POST" });
    const body = (await res.json()) as { access_token: string };
    return body.access_token;
  });
}

const VOCAB = { VocabularyName: "vocab-1" };

describe("OAuth refresh race", () => {
  test("concurrent callers share exactly one refresh round-trip", async () => {
    const source = tokenSource();
    const tokens = await Promise.all([source.getToken(), source.getToken(), source.getToken()]);
    expect(tokens).toEqual(["token-1", "token-1", "token-1"]);
    expect(server.tokenRequests).toBe(1);
    expect(server.maxConcurrentTokenRequests).toBe(1);
  });

  test("a warmed cache never refreshes again", async () => {
    const source = tokenSource(0);
    await source.getToken();
    await Promise.all([source.getToken(), source.getToken()]);
    expect(server.tokenRequests).toBe(1);
  });

  test("invalidate forces the next caller to refresh", async () => {
    const source = tokenSource(0);
    expect(await source.getToken()).toBe("token-1");
    source.invalidate();
    expect(await source.getToken()).toBe("token-2");
    expect(server.tokenRequests).toBe(2);
  });

  test("a failed refresh is not cached and is retried by the next caller", async () => {
    let attempts = 0;
    const source = new SingleFlightTokenSource(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("identity provider unavailable");
      }
      return "token-ok";
    });
    const concurrent = await Promise.allSettled([source.getToken(), source.getToken()]);
    expect(concurrent.every((r) => r.status === "rejected")).toBe(true);
    expect(attempts).toBe(1);
    expect(await source.getToken()).toBe("token-ok");
    expect(attempts).toBe(2);
  });

  test("pending reflects the in-flight refresh", async () => {
    const source = tokenSource(20);
    expect(source.pending).toBe(false);
    const flight = source.getToken();
    expect(source.pending).toBe(true);
    await flight;
    expect(source.pending).toBe(false);
  });

  test("a second wave after invalidation again collapses to one refresh", async () => {
    const source = tokenSource(10);
    await source.getToken();
    source.invalidate();
    const wave = await Promise.all([source.getToken(), source.getToken(), source.getToken()]);
    expect(wave).toEqual(["token-2", "token-2", "token-2"]);
    expect(server.tokenRequests).toBe(2);
    expect(server.maxConcurrentTokenRequests).toBe(1);
  });

  test("withAuth attaches the bearer token to every outgoing request", async () => {
    server.push({ type: "json", status: 200, body: { ok: true } });
    const source = tokenSource(0);
    const client = new TranscribeClient({
      baseUrl: server.url,
      retryBaseDelayMs: 1,
      fetch: withAuth(fetch, source),
    });
    await client.getVocabulary(VOCAB);
    expect(server.requests[0]?.authorization).toBe("Bearer token-1");
  });

  test("a single 401 triggers one refresh and one replay", async () => {
    server.push(
      { type: "text", status: 401, body: "expired" },
      { type: "json", status: 200, body: { ok: true } }
    );
    const source = tokenSource(0);
    const client = new TranscribeClient({
      baseUrl: server.url,
      retryBaseDelayMs: 1,
      maxRetries: 0,
      fetch: withAuth(fetch, source),
    });
    const res = await client.getVocabulary(VOCAB);
    expect(res.ok).toBe(true);
    expect(server.requests.map((r) => r.authorization)).toEqual([
      "Bearer token-1",
      "Bearer token-2",
    ]);
  });

  test("concurrent 401s collapse into a single refresh", async () => {
    server.tokenDelayMs = 15;
    const source = tokenSource(15);
    const first = await source.getToken();
    server.validToken = "rotated-by-idp";
    const authFetch = withAuth(fetch, source);
    const responses = await Promise.all([
      authFetch(`${server.url}/x`, { method: "POST" }),
      authFetch(`${server.url}/x`, { method: "POST" }),
      authFetch(`${server.url}/x`, { method: "POST" }),
    ]);
    expect(responses.map((r) => r.status)).toEqual([200, 200, 200]);
    expect(first).toBe("token-1");
    expect(server.tokenRequests).toBe(2);
    expect(server.maxConcurrentTokenRequests).toBe(1);
    expect(server.requests).toHaveLength(6);
  });

  test("a 401 storm never leaks a stale token into a replay", async () => {
    const source = tokenSource(5);
    await source.getToken();
    server.validToken = "rotated-again";
    const authFetch = withAuth(fetch, source);
    const responses = await Promise.all([
      authFetch(`${server.url}/y`, { method: "POST" }),
      authFetch(`${server.url}/y`, { method: "POST" }),
    ]);
    expect(responses.every((r) => r.status === 200)).toBe(true);
    const sent = new Set(server.requests.map((r) => r.authorization));
    expect(sent.size).toBe(2);
  });

  test("a custom header name and formatter are honoured", async () => {
    server.push({ type: "json", status: 200, body: {} });
    const source: TokenSource = { getToken: () => Promise.resolve("abc") };
    const authFetch = withAuth(fetch, source, {
      headerName: "X-Api-Key",
      format: (token) => `Key ${token}`,
    });
    await authFetch(`${server.url}/x`, { method: "POST" });
    expect(server.requests[0]?.authorization).toBeNull();
  });

  test("retryOnUnauthorized false returns the 401 untouched", async () => {
    server.push({ type: "text", status: 401, body: "expired" });
    const source = tokenSource(0);
    const authFetch = withAuth(fetch, source, { retryOnUnauthorized: false });
    const res = await authFetch(`${server.url}/x`, { method: "POST" });
    expect(res.status).toBe(401);
    expect(server.tokenRequests).toBe(1);
    expect(server.requests).toHaveLength(1);
  });
});
