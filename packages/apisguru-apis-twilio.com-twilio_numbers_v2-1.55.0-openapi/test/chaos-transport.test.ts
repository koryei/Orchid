/**
 * Stateful chaos HTTP tests for the SDK transport: rate limits with
 * `Retry-After`, transient 5xx retries, timeouts, malformed bodies, empty 204
 * responses and retry replay fidelity against a real local mock server.
 */
import { describe, expect, test } from "bun:test";
import { NumbersApiError, encodeForm, type NumbersClientOptions } from "../src/client";
import { BUNDLE_SID, json, makeClient, settle, withServer } from "./chaos-kit";

describe("chaos: rate limits and backoff", () => {
  test("429 with Retry-After is retried after the advertised delay", async () => {
    await withServer(
      (_hit, index) =>
        index === 0 ? json(429, { message: "rate limited" }, { "Retry-After": "1" }) : json(200, { sid: BUNDLE_SID }),
      async (server) => {
        const started = Date.now();
        const bundle = await makeClient(server.baseUrl, { maxRetries: 1 }).fetchBundle(BUNDLE_SID);
        expect(bundle.sid).toBe(BUNDLE_SID);
        expect(server.hits).toHaveLength(2);
        expect(Date.now() - started).toBeGreaterThanOrEqual(950);
      }
    );
  });

  test("429 without Retry-After falls back to linear backoff", async () => {
    await withServer(
      (_hit, index) => (index < 2 ? json(429, { message: "slow down" }) : json(200, { sid: BUNDLE_SID })),
      async (server) => {
        const bundle = await makeClient(server.baseUrl, { maxRetries: 2, baseDelayMs: 5 }).fetchBundle(BUNDLE_SID);
        expect(bundle.sid).toBe(BUNDLE_SID);
        expect(server.hits).toHaveLength(3);
      }
    );
  });

  test("429 exposes the parsed error body and retry hint once retries are exhausted", async () => {
    await withServer(
      () => json(429, { code: 20429, message: "Too many requests" }, { "Retry-After": "1" }),
      async (server) => {
        const outcome = await settle(makeClient(server.baseUrl, { maxRetries: 1 }).fetchBundle(BUNDLE_SID));
        expect(outcome.ok).toBe(false);
        if (outcome.ok) return;
        const error = outcome.error as NumbersApiError;
        expect(error instanceof NumbersApiError).toBe(true);
        expect(error.status).toBe(429);
        expect((error.body as { code: number }).code).toBe(20429);
        expect(error.retryAfterMs).toBe(1000);
        expect(server.hits).toHaveLength(2);
      }
    );
  });

  test("Retry-After is capped so a hostile header cannot stall the client", async () => {
    await withServer(
      () => json(429, {}, { "Retry-After": "86400" }),
      async (server) => {
        const outcome = await settle(makeClient(server.baseUrl, { maxRetries: 0 }).fetchBundle(BUNDLE_SID));
        expect(outcome.ok).toBe(false);
        if (outcome.ok) return;
        expect((outcome.error as NumbersApiError).retryAfterMs).toBe(5000);
        expect(server.hits).toHaveLength(1);
      }
    );
  });
});

describe("chaos: transient outages", () => {
  test("retries 502, 503 and 504 in sequence before succeeding", async () => {
    const statuses = [502, 503, 504];
    await withServer(
      (_hit, index) => {
        const status = statuses[index];
        return status === undefined ? json(200, { sid: BUNDLE_SID }) : json(status, { message: `outage ${status}` });
      },
      async (server) => {
        const bundle = await makeClient(server.baseUrl, { maxRetries: 3 }).fetchBundle(BUNDLE_SID);
        expect(bundle.sid).toBe(BUNDLE_SID);
        expect(server.hits).toHaveLength(4);
      }
    );
  });

  test("gives up after maxRetries persistent 503 responses", async () => {
    await withServer(
      () => json(503, { message: "still down" }),
      async (server) => {
        const outcome = await settle(makeClient(server.baseUrl, { maxRetries: 2 }).fetchBundle(BUNDLE_SID));
        expect(outcome.ok).toBe(false);
        if (outcome.ok) return;
        expect((outcome.error as NumbersApiError).status).toBe(503);
        expect(server.hits).toHaveLength(3);
      }
    );
  });

  test("does not retry a 404", async () => {
    await withServer(
      () => json(404, { message: "not found" }),
      async (server) => {
        const outcome = await settle(makeClient(server.baseUrl, { maxRetries: 3 }).fetchBundle(BUNDLE_SID));
        expect(outcome.ok).toBe(false);
        expect(server.hits).toHaveLength(1);
      }
    );
  });

  test("retries a transport-level failure and then succeeds", async () => {
    await withServer(
      () => json(200, { sid: BUNDLE_SID }),
      async (server) => {
        let attempts = 0;
        const flaky = (async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
          attempts += 1;
          if (attempts === 1) throw new TypeError("connection reset");
          return fetch(input, init);
        }) as unknown as typeof globalThis.fetch;
        const options: Partial<NumbersClientOptions> = { maxRetries: 1, fetch: flaky };
        const bundle = await makeClient(server.baseUrl, options).fetchBundle(BUNDLE_SID);
        expect(bundle.sid).toBe(BUNDLE_SID);
        expect(attempts).toBe(2);
        expect(server.hits).toHaveLength(1);
      }
    );
  });
});

describe("chaos: timeouts", () => {
  test("aborts a hanging response and surfaces the abort", async () => {
    await withServer(
      () => "hang",
      async (server) => {
        const outcome = await settle(makeClient(server.baseUrl, { timeoutMs: 20 }).fetchBundle(BUNDLE_SID));
        expect(outcome.ok).toBe(false);
        if (outcome.ok) return;
        expect(outcome.error instanceof Error).toBe(true);
      }
    );
  });

  test("a timeout is retried and can recover on a later attempt", async () => {
    await withServer(
      (_hit, index) => (index === 0 ? "hang" : json(200, { sid: BUNDLE_SID })),
      async (server) => {
        const bundle = await makeClient(server.baseUrl, { timeoutMs: 20, maxRetries: 1 }).fetchBundle(BUNDLE_SID);
        expect(bundle.sid).toBe(BUNDLE_SID);
        expect(server.hits.length).toBeGreaterThanOrEqual(2);
      }
    );
  });
});

describe("chaos: malformed and empty bodies", () => {
  test("returns malformed JSON as raw text instead of throwing", async () => {
    await withServer(
      () => new Response('{"sid": "BU1",', { status: 200, headers: { "Content-Type": "application/json" } }),
      async (server) => {
        const body = await makeClient(server.baseUrl).fetchBundle(BUNDLE_SID);
        expect(body as unknown).toBe('{"sid": "BU1",');
      }
    );
  });

  test("keeps the raw body on a malformed JSON error response", async () => {
    await withServer(
      () => new Response("<html>bad gateway</html>", { status: 500 }),
      async (server) => {
        const outcome = await settle(makeClient(server.baseUrl).fetchBundle(BUNDLE_SID));
        expect(outcome.ok).toBe(false);
        if (outcome.ok) return;
        const error = outcome.error as NumbersApiError;
        expect(error.status).toBe(500);
        expect(error.body).toBe("<html>bad gateway</html>");
      }
    );
  });

  test("treats an empty 204 as undefined", async () => {
    await withServer(
      () => new Response(null, { status: 204 }),
      async (server) => {
        const result = await makeClient(server.baseUrl).deleteBundle(BUNDLE_SID);
        expect(result).toBeUndefined();
        expect(server.hits[0]?.method).toBe("DELETE");
      }
    );
  });

  test("treats an empty 200 body as undefined", async () => {
    await withServer(
      () => new Response("", { status: 200 }),
      async (server) => {
        const result = await makeClient(server.baseUrl).createEvaluation(BUNDLE_SID);
        expect(result).toBeUndefined();
      }
    );
  });

  test("ignores Retry-After on a successful response", async () => {
    await withServer(
      () => json(200, { sid: BUNDLE_SID }, { "Retry-After": "30" }),
      async (server) => {
        const started = Date.now();
        const bundle = await makeClient(server.baseUrl, { maxRetries: 2 }).fetchBundle(BUNDLE_SID);
        expect(bundle.sid).toBe(BUNDLE_SID);
        expect(Date.now() - started).toBeLessThan(1000);
        expect(server.hits).toHaveLength(1);
      }
    );
  });
});

describe("chaos: request fidelity across retries", () => {
  test("replays the same method, path and form body on every attempt", async () => {
    const form = { FriendlyName: "EU", Email: "ops@example.com" };
    const expectedBody = encodeForm(form);
    await withServer(
      (_hit, index) => (index < 2 ? json(503, {}) : json(201, { sid: BUNDLE_SID })),
      async (server) => {
        await makeClient(server.baseUrl, { maxRetries: 2 }).createBundle(form);
        expect(server.hits).toHaveLength(3);
        for (const hit of server.hits) {
          expect(hit.method).toBe("POST");
          expect(hit.path).toBe("/v2/RegulatoryCompliance/Bundles");
          expect(hit.body).toBe(expectedBody);
        }
      }
    );
  });

  test("sends the authorization header and encoded query on every request", async () => {
    await withServer(
      () => json(200, { results: [] }),
      async (server) => {
        await makeClient(server.baseUrl).listBundles({ Status: "draft", PageSize: 5, FriendlyName: "a b" });
        const hit = server.hits[0];
        expect(hit?.authorization).toBe("Basic dGVzdDp0ZXN0");
        expect(hit?.search).toBe("?Status=draft&PageSize=5&FriendlyName=a+b");
      }
    );
  });

  test("keeps concurrent requests independent", async () => {
    await withServer(
      (hit) => json(200, { sid: hit.path.split("/").pop() ?? "" }),
      async (server) => {
        const client = makeClient(server.baseUrl, { maxRetries: 0 });
        const results = await Promise.all([
          client.fetchBundle("BU1"),
          client.fetchBundle("BU2"),
          client.fetchEndUser("IT1"),
        ]);
        expect(results.map((entry) => entry.sid)).toEqual(["BU1", "BU2", "IT1"]);
        expect(server.hits).toHaveLength(3);
      }
    );
  });
});
