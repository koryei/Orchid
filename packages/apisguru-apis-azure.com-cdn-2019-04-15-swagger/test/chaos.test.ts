import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient } from "../src/client";
import { PROFILE_PAYLOAD } from "./chaos-head";
import { ENDPOINT_PARAMS, PROFILE_PARAMS, RESOURCE_GROUP } from "./fixtures";
import { emptyReply, jsonReply, scriptedFetch, truncatedResponse, wait, type Reply } from "./chaos-server";

describe("chaos: 429 rate limiting", () => {
  test("honours Retry-After seconds then succeeds", async () => {
    const { fetch, calls } = scriptedFetch([
      jsonReply({ code: "TooManyRequests" }, 429, { "Retry-After": "1" }),
      jsonReply(PROFILE_PAYLOAD),
    ]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const started = Date.now();
    const profile = await client.profilesGet(PROFILE_PARAMS);
    expect(profile.name).toBe("orchid-profile");
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("caps a hostile Retry-After at the 2s ceiling", async () => {
    const { fetch, calls } = scriptedFetch([jsonReply({ code: "TooManyRequests" }, 429, { "Retry-After": "3600" })]);
    const client = new OrchidClient({ fetch, maxRetries: 1 });
    const started = Date.now();
    const error = await client.profilesGet(PROFILE_PARAMS).catch((reason: unknown) => reason);
    const elapsed = Date.now() - started;
    expect(error instanceof ApiError).toBe(true);
    expect(calls).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(1_900);
    expect(elapsed).toBeLessThan(3_000);
  });

  test("falls back to linear backoff when Retry-After is not a number", async () => {
    const { fetch, calls } = scriptedFetch([
      jsonReply({ code: "TooManyRequests" }, 429, { "Retry-After": "not-a-date" }),
      jsonReply(PROFILE_PAYLOAD),
    ]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.profilesGet(PROFILE_PARAMS)).resolves.toEqual(PROFILE_PAYLOAD);
    expect(calls).toHaveLength(2);
  });

  test("surfaces the last 429 body after retries are exhausted", async () => {
    const { fetch, calls } = scriptedFetch([jsonReply({ code: "TooManyRequests", message: "quota" }, 429)]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.profilesGet(PROFILE_PARAMS).catch((reason: unknown) => reason);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "TooManyRequests", message: "quota" });
    }
    expect(calls).toHaveLength(3);
  });
});

describe("chaos: transient 5xx outages", () => {
  for (const status of [502, 503, 504]) {
    test(`retries ${status} once and recovers`, async () => {
      const { fetch, calls } = scriptedFetch([jsonReply({ code: "Transient" }, status), jsonReply(PROFILE_PAYLOAD)]);
      const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
      await expect(client.profilesGet(PROFILE_PARAMS)).resolves.toEqual(PROFILE_PAYLOAD);
      expect(calls).toHaveLength(2);
    });
  }

  test("retries a mixed 502/503/504 sequence up to the retry budget", async () => {
    const { fetch, calls } = scriptedFetch([
      jsonReply({}, 502),
      jsonReply({}, 503),
      jsonReply({}, 504),
      jsonReply(PROFILE_PAYLOAD),
    ]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.profilesGet(PROFILE_PARAMS)).resolves.toEqual(PROFILE_PAYLOAD);
    expect(calls).toHaveLength(4);
  });

  test("never retries a 500 that is not transient", async () => {
    const { fetch, calls } = scriptedFetch([jsonReply({ code: "Internal" }, 500)]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.profilesGet(PROFILE_PARAMS)).rejects.toThrow("HTTP 500");
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging request after timeoutMs", async () => {
    const { fetch } = scriptedFetch([{ hang: true }]);
    const client = new OrchidClient({ fetch, timeoutMs: 25, maxRetries: 0 });
    const error = await client.profilesGet(PROFILE_PARAMS).catch((reason: unknown) => reason);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toBe("Request aborted");
    }
  });

  test("retries a hanging request and succeeds on the next attempt", async () => {
    const { fetch, calls } = scriptedFetch([{ hang: true }, jsonReply(PROFILE_PAYLOAD)]);
    const client = new OrchidClient({ fetch, timeoutMs: 25, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.profilesGet(PROFILE_PARAMS)).resolves.toEqual(PROFILE_PAYLOAD);
    expect(calls).toHaveLength(2);
  });

  test("a caller signal stops the retry loop instead of sleeping through it", async () => {
    const { fetch, calls } = scriptedFetch([jsonReply({}, 503)]);
    const controller = new AbortController();
    const client = new OrchidClient({ fetch, baseDelayMs: 5_000, maxRetries: 3 });
    const pending = client.profilesGet(PROFILE_PARAMS, { signal: controller.signal });
    await wait(10);
    controller.abort();
    const error = await pending.catch((reason: unknown) => reason);
    expect(error instanceof Error).toBe(true);
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: malformed and truncated payloads", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    const { fetch } = scriptedFetch([{ status: 200, body: '{"value": [' }]);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.profilesGet(PROFILE_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("keeps the HTTP status when an error body is malformed", async () => {
    const { fetch } = scriptedFetch([{ status: 404, body: "<html>gone</html>" }]);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.profilesGet(PROFILE_PARAMS).catch((reason: unknown) => reason);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toBeNull();
    }
  });

  test("propagates a truncated response stream as a redacted error", async () => {
    const { fetch } = scriptedFetch([{ response: truncatedResponse }]);
    const client = new OrchidClient({ fetch, accessToken: "token-abcdefghijklmnopqrstuvwxyz", maxRetries: 0 });
    const error = await client.profilesGet(PROFILE_PARAMS).catch((reason: unknown) => reason);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message.includes("token-abcdefghijklmnopqrstuvwxyz")).toBe(false);
    }
  });

  test("returns undefined for an empty 204 response", async () => {
    const { fetch } = scriptedFetch([emptyReply(204)]);
    const client = new OrchidClient({ fetch });
    await expect(client.endpointsDelete(ENDPOINT_PARAMS)).resolves.toBeUndefined();
  });

  test("returns undefined for an empty 202 response", async () => {
    const { fetch } = scriptedFetch([emptyReply(202)]);
    const client = new OrchidClient({ fetch });
    await expect(client.endpointsPurgeContent(ENDPOINT_PARAMS, { contentPaths: ["/a.png"] })).resolves.toBeUndefined();
  });

  test("parses a 200 response whose body is an explicit JSON null", async () => {
    const { fetch } = scriptedFetch([{ status: 200, body: "null" }]);
    const client = new OrchidClient({ fetch });
    const result: unknown = await client.profilesDelete(PROFILE_PARAMS);
    expect(result).toBeNull();
  });
});

describe("chaos: stateful mock behaviour", () => {
  test("the mock changes its answer on every request", async () => {
    const script: Reply[] = [jsonReply({}, 503), jsonReply({}, 429), jsonReply(PROFILE_PAYLOAD)];
    const { fetch, calls } = scriptedFetch(script);
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.profilesGet(PROFILE_PARAMS)).resolves.toEqual(PROFILE_PAYLOAD);
    expect(calls).toHaveLength(3);
  });

  test("query parameters survive retries unchanged", async () => {
    const { fetch, calls } = scriptedFetch([jsonReply({}, 502), jsonReply(PROFILE_PAYLOAD)]);
    const client = createClient({ fetch, baseDelayMs: 1, maxRetries: 1, apiVersion: "2019-04-15" });
    await client.profilesGet(PROFILE_PARAMS);
    expect(calls.map((call) => call.url.searchParams.get("api-version"))).toEqual(["2019-04-15", "2019-04-15"]);
    expect(calls[1]?.url.pathname).toContain(`/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Cdn/profiles`);
  });
});
