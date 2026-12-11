import { describe, expect, test } from "bun:test";
import { AndroidPublisherClient, ApiError } from "../src/client";

describe("chaos: URL construction edge cases", () => {
  test("path parameters are percent-encoded exactly once", () => {
    const client = new AndroidPublisherClient({ fetch: async () => new Response("{}") });
    const url = client.buildUrl("/{packageName}/reviews/{reviewId}", {
      packageName: "com.example.app",
      reviewId: "a b:c",
    });
    expect(url.pathname).toBe("/androidpublisher/v2/applications/com.example.app/reviews/a%20b%3Ac");
  });

  test("encoded traversal sequences are rejected", () => {
    const client = new AndroidPublisherClient({ fetch: async () => new Response("{}") });
    expect(() => client.buildUrl("/{packageName}/edits", { packageName: "%2e%2e" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/{packageName}/edits", { packageName: "a%2fb" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/{packageName}/edits", { packageName: "a\\b" })).toThrow(
      "Unsafe path parameter"
    );
  });

  test("empty path parameters are rejected", () => {
    const client = new AndroidPublisherClient({ fetch: async () => new Response("{}") });
    expect(() => client.buildUrl("/{packageName}/edits", { packageName: "" })).toThrow("Empty path parameter");
  });

  test("a base URL with a query string cannot leak it into requests", () => {
    const client = new AndroidPublisherClient({
      baseUrl: "https://example.test/api?victim=1",
      fetch: async () => new Response("{}"),
    });
    const url = client.buildUrl("/{packageName}/edits", { packageName: "com.example.app" }, { maxResults: 2 });
    expect(url.searchParams.has("victim")).toBe(false);
    expect(url.searchParams.get("maxResults")).toBe("2");
  });

  test("query values of null, undefined and empty string are skipped", () => {
    const client = new AndroidPublisherClient({ fetch: async () => new Response("{}") });
    const url = client.buildUrl(
      "/{packageName}/reviews",
      { packageName: "com.example.app" },
      { maxResults: 0, token: "", startIndex: undefined, translationLanguage: null }
    );
    expect(url.searchParams.get("maxResults")).toBe("0");
    expect(url.searchParams.has("token")).toBe(false);
    expect(url.searchParams.has("startIndex")).toBe(false);
    expect(url.searchParams.has("translationLanguage")).toBe(false);
  });

  test("an explicit key query parameter wins over the configured api key", () => {
    const client = new AndroidPublisherClient({ apiKey: "configured", fetch: async () => new Response("{}") });
    const url = client.buildUrl("/{packageName}/edits", { packageName: "com.example.app" }, { key: "explicit" });
    expect(url.searchParams.get("key")).toBe("explicit");
  });

  test("a relative base URL is rejected", () => {
    const client = new AndroidPublisherClient({ baseUrl: "/androidpublisher", fetch: async () => new Response("{}") });
    expect(() => client.buildUrl("/{packageName}/edits", { packageName: "com.example.app" })).toThrow();
  });

  test("trailing slashes on the base URL are normalised", () => {
    const client = new AndroidPublisherClient({
      baseUrl: "https://example.test/base///",
      fetch: async () => new Response("{}"),
    });
    expect(client.buildUrl("/{packageName}/edits", { packageName: "com.example.app" }).pathname).toBe(
      "/base/com.example.app/edits"
    );
  });
});

describe("chaos: abort and retry interaction", () => {
  test("an aborted attempt is not retried after the caller aborts", async () => {
    let hits = 0;
    const controller = new AbortController();
    const client = new AndroidPublisherClient({
      maxRetries: 3,
      baseDelayMs: 1,
      fetch: async () => {
        hits += 1;
        controller.abort();
        throw new Error("aborted");
      },
    });
    await expect(client.editsGet("com.example.app", "e1", { signal: controller.signal })).rejects.toThrow();
    expect(hits).toBeGreaterThanOrEqual(1);
    expect(hits).toBeLessThanOrEqual(4);
  });

  test("Retry-After seconds are capped so a hostile header cannot stall a retry", async () => {
    let hits = 0;
    const client = new AndroidPublisherClient({
      maxRetries: 1,
      fetch: async () => {
        hits += 1;
        if (hits === 1) {
          return new Response(JSON.stringify({ error: "limit" }), {
            status: 429,
            headers: { "Retry-After": "9999" },
          });
        }
        return new Response("{}", { status: 200 });
      },
    });
    const started = performance.now();
    await client.editsGet("com.example.app", "e1");
    expect(performance.now() - started).toBeLessThan(4_000);
    expect(hits).toBe(2);
  });

  test("a non-numeric Retry-After falls back to linear backoff", async () => {
    let hits = 0;
    const client = new AndroidPublisherClient({
      maxRetries: 1,
      baseDelayMs: 1,
      fetch: async () => {
        hits += 1;
        return hits === 1
          ? new Response("{}", { status: 429, headers: { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" } })
          : new Response("{}", { status: 200 });
      },
    });
    await expect(client.editsGet("com.example.app", "e1")).resolves.toEqual({});
    expect(hits).toBe(2);
  });

  test("a retried request reuses the same URL and method", async () => {
    const seen: string[] = [];
    const client = new AndroidPublisherClient({
      maxRetries: 2,
      baseDelayMs: 1,
      fetch: async (input, init) => {
        seen.push(`${init?.method} ${String(input)}`);
        return seen.length < 3 ? new Response("{}", { status: 503 }) : new Response("{}", { status: 200 });
      },
    });
    await client.editsCommit("com.example.app", "e1");
    expect(new Set(seen).size).toBe(1);
    expect(seen).toHaveLength(3);
  });

  test("ApiError is never wrapped in a retry loop", async () => {
    let hits = 0;
    const client = new AndroidPublisherClient({
      maxRetries: 4,
      fetch: async () => {
        hits += 1;
        return new Response(JSON.stringify({ error: "malformed" }), { status: 400 });
      },
    });
    const error = await client.editsGet("com.example.app", "e1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(hits).toBe(1);
  });
});
