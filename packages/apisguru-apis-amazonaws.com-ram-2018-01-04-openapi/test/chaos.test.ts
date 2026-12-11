import { describe, expect, test } from "bun:test";
import { RamApiError, RamClient, createClient, type JsonObject } from "../src/client";
import { appendQuery } from "../src/url";
import { MAX_BACKOFF_MS, computeBackoff, parseRetryAfter } from "../src/resilience";
import { withRetry } from "../src/retry-fetch";
import { callAt, emptyResponse, hangingFetch, jsonResponse, mockFetch, textResponse } from "./helpers";

const BASE = "https://ram.us-east-1.amazonaws.com";
const SHARE_ARN = "arn:aws:ram:us-east-1:123456789012:resource-share/abc";
const PERMISSION_ARN = "arn:aws:ram::123456789012:permission/p1";

describe("chaos: throttling", () => {
  test("429 with Retry-After seconds is retried and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0
        ? jsonResponse({ reason: "throttled" }, 429, { "Retry-After": "0" })
        : jsonResponse({ returnValue: true })
    );

    const res = await new RamClient({ fetch, maxRetries: 3 }).listResourceTypes();

    expect(res).toEqual({ returnValue: true });
    expect(calls).toHaveLength(2);
  });

  test("a 429 with an HTTP-date Retry-After does not stall the SDK", async () => {
    const future = new Date(Date.now() + 3_600_000).toUTCString();
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0 ? jsonResponse({}, 429, { "Retry-After": future }) : jsonResponse({ ok: true })
    );

    const started = Date.now();
    await new RamClient({ fetch, maxRetries: 1 }).listPermissions();
    const elapsed = Date.now() - started;

    expect(calls).toHaveLength(2);
    expect(elapsed).toBeLessThan(10_000);
  });

  test("withRetry clamps a hostile HTTP-date Retry-After", async () => {
    const future = new Date(Date.now() + 3_600_000).toUTCString();
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0 ? jsonResponse({}, 429, { "Retry-After": future }) : jsonResponse({ ok: true })
    );

    const started = Date.now();
    const response = await withRetry(fetch, { maxRetries: 1 })(`${BASE}/listpermissions`);
    const elapsed = Date.now() - started;

    expect(response.status).toBe(200);
    expect(calls).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(MAX_BACKOFF_MS - 100);
    expect(elapsed).toBeLessThan(10_000);
  });

  test("429 without Retry-After falls back to exponential backoff", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index < 2 ? jsonResponse({}, 429) : jsonResponse({ returnValue: true })
    );

    const started = Date.now();
    await new RamClient({ fetch, maxRetries: 3 }).listPermissions();
    const elapsed = Date.now() - started;

    expect(calls).toHaveLength(3);
    expect(elapsed).toBeGreaterThanOrEqual(140);
  });

  test("429 exhausted raises RamApiError with status 429", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ reason: "slow down" }, 429));
    let caught: unknown;
    try {
      await new RamClient({ fetch, maxRetries: 2 }).listPermissions();
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(RamApiError);
    expect((caught as RamApiError).status).toBe(429);
    expect(calls).toHaveLength(3);
  });
});

describe("chaos: transient outages", () => {
  test("502 Bad Gateway is retried and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0 ? textResponse("bad gateway", 502) : jsonResponse({ policies: ["p"] })
    );

    const res = await new RamClient({ fetch, maxRetries: 2 }).getResourcePolicies({
      resourceArns: [SHARE_ARN],
    });

    expect(res.policies).toEqual(["p"]);
    expect(calls).toHaveLength(2);
  });

  test("503 Service Unavailable is retried and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0 ? textResponse("unavailable", 503) : jsonResponse({ nextToken: "t2" })
    );

    const res = await new RamClient({ fetch, maxRetries: 2 }).listResourceTypes();

    expect(res.nextToken).toBe("t2");
    expect(calls).toHaveLength(2);
  });

  test("504 Gateway Timeout is retried and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0 ? textResponse("gateway timeout", 504) : jsonResponse({ resources: [] })
    );

    const res = await new RamClient({ fetch, maxRetries: 2 }).listResources({
      resourceOwner: "SELF",
    });

    expect(res.resources).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("503 exhausted stops after maxRetries and preserves the body", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ message: "down" }, 503));
    let caught: unknown;
    try {
      await new RamClient({ fetch, maxRetries: 1 }).listResourceTypes();
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(RamApiError);
    expect(((caught as RamApiError).body as JsonObject).message).toBe("down");
    expect(calls).toHaveLength(2);
  });

  test("500 is retried while 400 is not", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0 ? jsonResponse({}, 500) : jsonResponse({ returnValue: true })
    );
    await new RamClient({ fetch, maxRetries: 2 }).listPermissions();
    expect(calls).toHaveLength(2);

    const bad = mockFetch(() => jsonResponse({ message: "bad input" }, 400));
    let caught: unknown;
    try {
      await new RamClient({ fetch: bad.fetch, maxRetries: 2 }).listPermissions();
    } catch (error) {
      caught = error;
    }
    expect((caught as RamApiError).status).toBe(400);
    expect(bad.calls).toHaveLength(1);
  });

  test("maxRetries 0 makes exactly one attempt", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}, 503));
    let caught: unknown;
    try {
      await new RamClient({ fetch, maxRetries: 0 }).listPermissions();
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(RamApiError);
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging socket is aborted by the timeout", async () => {
    const client = new RamClient({ fetch: hangingFetch(), timeoutMs: 5, maxRetries: 0 });
    let caught: unknown;
    try {
      await client.getPermission({ permissionArn: PERMISSION_ARN });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeDefined();
    expect((caught as Error).name).toBe("AbortError");
  });

  test("an abort during backoff stops the retry loop", async () => {
    const controller = new AbortController();
    const { fetch, calls } = mockFetch(() => {
      controller.abort();
      return jsonResponse({}, 429, { "Retry-After": "5" });
    });

    let caught: unknown;
    try {
      await withRetry(fetch, { maxRetries: 3, signal: controller.signal })(
        `${BASE}/listpermissions`,
        { method: "POST" }
      );
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeDefined();
    expect(calls).toHaveLength(1);
  });

  test("an already-aborted signal fails without touching the network", async () => {
    const controller = new AbortController();
    controller.abort();
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    let caught: unknown;
    try {
      await withRetry(fetch, { signal: controller.signal })(`${BASE}/listpermissions`);
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeDefined();
    expect(calls).toHaveLength(0);
  });

  test("withRetry returns a non-retryable response untouched", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ message: "nope" }, 403));
    const response = await withRetry(fetch, { maxRetries: 3 })(`${BASE}/listpermissions`);
    expect(response.status).toBe(403);
    expect(calls).toHaveLength(1);
  });

  test("withRetry retries 429 and finally returns the successful response", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0 ? jsonResponse({}, 429, { "Retry-After": "0" }) : jsonResponse({ ok: true })
    );
    const response = await withRetry(fetch, { maxRetries: 2 })(`${BASE}/listpermissions`);
    expect(response.status).toBe(200);
    expect(calls).toHaveLength(2);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON success body is returned as raw text", async () => {
    const { fetch } = mockFetch(() => textResponse('{"resourceShares": ['));
    const res = await new RamClient({ fetch }).getResourceShares({ resourceOwner: "SELF" });
    expect(res as unknown).toBe('{"resourceShares": [');
  });

  test("truncated JSON error body is kept verbatim on RamApiError", async () => {
    const { fetch } = mockFetch(() => textResponse('{"message": "trunc', 500));
    let caught: unknown;
    try {
      await new RamClient({ fetch, maxRetries: 0 }).getResourceShares({ resourceOwner: "SELF" });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(RamApiError);
    expect((caught as RamApiError).body).toBe('{"message": "trunc');
  });

  test("an empty 204 resolves to undefined instead of throwing", async () => {
    const { fetch, calls } = mockFetch(() => emptyResponse(204));
    const res = await new RamClient({ fetch }).deletePermission({ permissionArn: PERMISSION_ARN });
    expect(res).toBeUndefined();
    expect(callAt(calls, 0).method).toBe("DELETE");
  });

  test("a 200 with an empty body resolves to undefined", async () => {
    const { fetch } = mockFetch(() => emptyResponse(200));
    const res = await new RamClient({ fetch }).tagResource({ tags: [] });
    expect(res).toBeUndefined();
  });

  test("a null JSON body is preserved as null", async () => {
    const { fetch } = mockFetch(() => textResponse("null"));
    const res = await new RamClient({ fetch }).listResourceTypes();
    expect(res as unknown).toBeNull();
  });
});

describe("chaos: hostile input", () => {
  test("prototype pollution in a response body does not leak", async () => {
    const { fetch } = mockFetch(() =>
      textResponse('{"__proto__": {"polluted": true}, "resourceShares": []}')
    );
    await new RamClient({ fetch }).getResourceShares({ resourceOwner: "SELF" });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(Object.prototype, "polluted")).toBe(false);
  });

  test("CRLF in a query value is percent-encoded, never sent raw", () => {
    const path = appendQuery("/deleteresourceshare", {
      resourceShareArn: "arn\r\nX-Injected: 1",
    });
    expect(path).toBe("/deleteresourceshare?resourceShareArn=arn%0D%0AX-Injected%3A+1");
    expect(path.includes("\r")).toBe(false);
    expect(path.includes("\n")).toBe(false);
  });

  test("path traversal cannot escape the service origin", () => {
    const client = createClient();
    const hostile = [
      "/../../etc/passwd",
      "/a/../../b",
      "/\\evil.example.com/x",
      "//evil.example.com",
    ];
    for (const path of hostile) {
      expect(() => client.buildUrl(path)).toThrow();
    }
    expect(new URL(client.buildUrl("/a/%2e%2e/b")).origin).toBe(BASE);
  });

  test("an absolute URL in a path stays on the service origin", () => {
    const client = createClient();
    const url = new URL(client.buildUrl("https://evil.example.com/steal"));
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/https://evil.example.com/steal");
  });
});

describe("chaos: stateful mock server", () => {
  test("a per-request state machine drives retries to completion", async () => {
    const script = [429, 502, 503, 504, 200];
    const { fetch, calls } = mockFetch((_call, index) => {
      const status = script[index] ?? 200;
      if (status === 200) {
        return jsonResponse({ resourceShares: [{ name: "share" }] });
      }
      return jsonResponse({ attempt: index }, status, { "Retry-After": "0" });
    });

    const res = await new RamClient({ fetch, maxRetries: 4 }).getResourceShares({
      resourceOwner: "SELF",
    });

    expect(res.resourceShares?.[0]?.name).toBe("share");
    expect(calls).toHaveLength(5);
  });

  test("concurrent requests retry independently against shared server state", async () => {
    let served = 0;
    const { fetch, calls } = mockFetch(() => {
      served += 1;
      return served <= 2
        ? jsonResponse({}, 503, { "Retry-After": "0.05" })
        : jsonResponse({ ok: served });
    });
    const client = new RamClient({ fetch, maxRetries: 1 });

    const results = await Promise.all([client.listPermissions(), client.listPermissions()]);
    const echoed = results.map((r) => (r as JsonObject).ok).sort();

    expect(echoed).toEqual([3, 4]);
    expect(calls).toHaveLength(4);
  });

  test("keeps the request body byte-identical across retries", async () => {
    const payload = { resourceOwner: "SELF", maxResults: 25, name: "team-share" } as const;
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0
        ? jsonResponse({}, 429, { "Retry-After": "0" })
        : jsonResponse({ resourceShares: [] })
    );
    await new RamClient({ fetch, maxRetries: 1 }).getResourceShares(payload);
    expect(callAt(calls, 0).body).toBe(callAt(calls, 1).body);
    expect(JSON.parse(callAt(calls, 1).body ?? "{}")).toEqual(payload);
  });
});

describe("resilience primitives", () => {
  test("parseRetryAfter understands seconds, dates and garbage", () => {
    expect(parseRetryAfter(null)).toBeNull();
    expect(parseRetryAfter("")).toBeNull();
    expect(parseRetryAfter("2")).toBe(2000);
    expect(parseRetryAfter(" 0.5 ")).toBe(500);
    expect(parseRetryAfter("soonish")).toBeNull();
    const now = Date.parse("2015-10-21T07:28:00Z");
    expect(parseRetryAfter("Wed, 21 Oct 2015 07:28:30 GMT", now)).toBe(30_000);
    expect(parseRetryAfter("Wed, 21 Oct 2015 07:27:00 GMT", now)).toBe(0);
  });

  test("computeBackoff prefers the server hint and clamps it", () => {
    expect(computeBackoff({ attempt: 0, retryAfterMs: null })).toBe(50);
    expect(computeBackoff({ attempt: 3, retryAfterMs: null })).toBe(400);
    expect(computeBackoff({ attempt: 10, retryAfterMs: null })).toBe(MAX_BACKOFF_MS);
    expect(computeBackoff({ attempt: 0, retryAfterMs: 0 })).toBe(0);
    expect(computeBackoff({ attempt: 0, retryAfterMs: 250 })).toBe(250);
    expect(computeBackoff({ attempt: 0, retryAfterMs: 999_999 })).toBe(MAX_BACKOFF_MS);
  });
});
