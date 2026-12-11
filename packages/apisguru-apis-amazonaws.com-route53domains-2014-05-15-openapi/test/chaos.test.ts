import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import {
  Route53DomainsApiError,
  Route53DomainsClient,
  parseRetryAfter,
  type ApiResult,
  type RenewDomainRequest,
} from "../src/client";
import { SingleFlightCredentials } from "../src/security";
import {
  ChaosServer,
  hangBehavior,
  jsonBehavior,
  outageBehavior,
  rawBehavior,
  throttleBehavior,
} from "./harness";

const server = new ChaosServer().start();

function client(overrides: { maxRetries?: number; timeoutMs?: number } = {}): Route53DomainsClient {
  return new Route53DomainsClient({
    baseUrl: server.baseUrl,
    maxRetries: overrides.maxRetries ?? 2,
    timeoutMs: overrides.timeoutMs ?? 1_000,
  });
}

async function caught(run: () => Promise<unknown>): Promise<Error> {
  try {
    await run();
  } catch (err) {
    if (err instanceof Error) {
      return err;
    }
    throw new Error("thrown value was not an Error");
  }
  throw new Error("expected the call to reject");
}

/** Reads one field of a response body without trusting its shape. */
function field(body: ApiResult, key: string): unknown {
  return body[key];
}

/** Reads one field of a response array element. */
function item(value: unknown, index: number): ApiResult {
  const list = Array.isArray(value) ? value : [];
  const entry = list[index];
  return entry !== null && typeof entry === "object" ? (entry as ApiResult) : {};
}

beforeEach(() => {
  server.reset();
});

afterAll(() => {
  server.stop();
});

describe("chaos: 429 rate limiting", () => {
  test("honours Retry-After seconds and succeeds on the second attempt", async () => {
    server.enqueue(throttleBehavior("0"), jsonBehavior({ Domains: [{ DomainName: "a.example" }] }));
    const started = Date.now();

    const res = await client().listDomains({ MaxItems: 1 });

    expect(item(field(res, "Domains"), 0).DomainName).toBe("a.example");
    expect(server.hits).toBe(2);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("retries a 429 without Retry-After with linear backoff", async () => {
    server.enqueue(
      jsonBehavior({ __type: "ThrottlingException" }, 429),
      jsonBehavior({ TagList: [] })
    );

    const res = await client().listTagsForDomain({ DomainName: "a.example" });

    expect(field(res, "TagList")).toEqual([]);
    expect(server.hits).toBe(2);
  });

  test("surfaces the throttling error once retries are exhausted", async () => {
    server.fallback(jsonBehavior({ __type: "ThrottlingException", message: "slow down" }, 429));

    const err = await caught(() =>
      client({ maxRetries: 1 }).deleteDomain({ DomainName: "a.example" })
    );

    expect(err).toBeInstanceOf(Route53DomainsApiError);
    expect((err as Route53DomainsApiError).status).toBe(429);
    expect((err as Route53DomainsApiError).code).toBe("ThrottlingException");
    expect(server.hits).toBe(2);
  });

  test("clamps a hostile Retry-After so the caller is never stalled", () => {
    expect(parseRetryAfter("86400")).toBe(2_000);
    expect(parseRetryAfter("1")).toBe(1_000);
    expect(parseRetryAfter("0")).toBe(0);
    expect(parseRetryAfter("-5")).toBeNull();
    expect(parseRetryAfter("garbage")).toBeNull();
    expect(parseRetryAfter(null)).toBeNull();
  });

  test("understands an HTTP-date Retry-After", () => {
    const now = Date.parse("Wed, 21 Oct 2015 07:28:00 GMT");
    expect(parseRetryAfter("Wed, 21 Oct 2015 07:27:30 GMT", now)).toBe(0);
    expect(parseRetryAfter("Wed, 21 Oct 2015 07:28:01 GMT", now)).toBe(1_000);
  });
});

describe("chaos: transient outages", () => {
  test("retries 502, 503 and 504 in sequence and then succeeds", async () => {
    server.enqueue(
      outageBehavior(502),
      outageBehavior(503),
      outageBehavior(504),
      jsonBehavior({ OperationId: "op-recovered" })
    );

    const res = await client({ maxRetries: 3 }).renewDomain({
      DomainName: "a.example",
      CurrentExpiryYear: 2030,
    });

    expect(field(res, "OperationId")).toBe("op-recovered");
    expect(server.hits).toBe(4);
  });

  test("stops retrying an outage after maxRetries and reports the status", async () => {
    server.fallback(outageBehavior(503));

    const err = await caught(() =>
      client({ maxRetries: 2 }).pushDomain({ DomainName: "a.example", Target: "IPS" })
    );

    expect(err).toBeInstanceOf(Route53DomainsApiError);
    expect((err as Route53DomainsApiError).status).toBe(503);
    expect(server.hits).toBe(3);
  });

  test("does not retry a non-retryable 400", async () => {
    server.fallback(jsonBehavior({ __type: "InvalidInput" }, 400));

    await caught(() => client({ maxRetries: 3 }).getOperationDetail({ OperationId: "op-1" }));

    expect(server.hits).toBe(1);
  });

  test("recovers after a thrown network error", async () => {
    let attempts = 0;
    const flaky = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
      attempts += 1;
      if (attempts === 1) {
        throw new TypeError("network down");
      }
      return fetch(input, init);
    };
    server.fallback(jsonBehavior({ AuthCode: "code-1" }));
    const c = new Route53DomainsClient({
      baseUrl: server.baseUrl,
      fetch: flaky as unknown as typeof globalThis.fetch,
      maxRetries: 1,
    });

    const res = await c.retrieveDomainAuthCode({ DomainName: "a.example" });

    expect(field(res, "AuthCode")).toBe("code-1");
    expect(attempts).toBe(2);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging request once the timeout elapses", async () => {
    server.fallback(hangBehavior(200));
    const started = Date.now();

    const err = await caught(() =>
      client({ maxRetries: 0, timeoutMs: 25 }).getDomainDetail({ DomainName: "a.example" })
    );

    expect(err).toBeInstanceOf(Error);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("retries after a timeout when retries remain", async () => {
    server.enqueue(hangBehavior(200), jsonBehavior({ DomainName: "a.example" }));

    const res = await client({ maxRetries: 1, timeoutMs: 25 }).getDomainDetail({
      DomainName: "a.example",
    });

    expect(field(res, "DomainName")).toBe("a.example");
    expect(server.hits).toBe(2);
  });

  test("an external abort stops the caller promptly", async () => {
    server.enqueue(throttleBehavior("1"), jsonBehavior({}));
    const controller = new AbortController();
    const started = Date.now();
    const pending = client({ maxRetries: 3 }).viewBilling({}, { signal: controller.signal });
    setTimeout(() => controller.abort(), 10);

    await caught(() => pending);

    expect(Date.now() - started).toBeLessThan(500);
  });
});

describe("chaos: malformed and empty responses", () => {
  test("returns raw text when a 200 body is not JSON", async () => {
    server.fallback(rawBehavior("<html>not json</html>"));

    const res = await client().checkDomainAvailability({ DomainName: "a.example" });

    expect(res as unknown).toBe("<html>not json</html>");
  });

  test("keeps a malformed error body verbatim on the error", async () => {
    server.fallback(rawBehavior("oops", 400));

    const err = (await caught(() =>
      client().checkDomainAvailability({ DomainName: "a.example" })
    )) as Route53DomainsApiError;

    expect(err.status).toBe(400);
    expect(err.body).toBe("oops");
    expect(err.code).toBeUndefined();
  });

  test("treats an empty 204 as an empty result", async () => {
    server.fallback(rawBehavior("", 204));

    const res = await client().disableDomainAutoRenew({ DomainName: "a.example" });

    expect(res).toEqual({});
  });

  test("treats a 200 with an empty body as an empty object", async () => {
    server.fallback(rawBehavior("", 200));

    expect(await client().enableDomainAutoRenew({ DomainName: "a.example" })).toEqual({});
  });

  test("parses an error body whose __type carries a namespace prefix", async () => {
    server.fallback(
      jsonBehavior({ __type: "com.amazonaws.route53domains#DomainLimitExceeded" }, 400)
    );

    const err = (await caught(() =>
      client().registerDomain({
        DomainName: "a.example",
        DurationInYears: 1,
        AdminContact: {},
        RegistrantContact: {},
        TechContact: {},
      })
    )) as Route53DomainsApiError;

    expect(err.code).toBe("DomainLimitExceeded");
  });
});

describe("chaos: concurrent OAuth-style token refresh", () => {
  test("single-flight refresh serves 12 concurrent callers from one provider call", async () => {
    let calls = 0;
    const credentials = new SingleFlightCredentials(async () => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${calls}`;
    });

    const tokens = await Promise.all(Array.from({ length: 12 }, () => credentials.get()));

    expect(calls).toBe(1);
    expect(new Set(tokens).size).toBe(1);
  });

  test("an invalidation storm during an in-flight refresh collapses to one refetch", async () => {
    let calls = 0;
    const credentials = new SingleFlightCredentials(async () => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 3));
      return `token-${calls}`;
    });
    const generation = credentials.generationId;
    const first = credentials.get();
    for (let i = 0; i < 5; i += 1) {
      credentials.invalidate(generation);
    }
    await first;
    await Promise.all(Array.from({ length: 5 }, () => credentials.get()));

    expect(calls).toBe(2);
  });

  test("a failed refresh is shared by every waiter and leaks no token", async () => {
    let calls = 0;
    const credentials = new SingleFlightCredentials(async () => {
      calls += 1;
      throw new Error("provider exploded");
    });

    const results = await Promise.allSettled([
      credentials.get(),
      credentials.get(),
      credentials.get(),
    ]);

    expect(calls).toBe(1);
    for (const result of results) {
      expect(result.status).toBe("rejected");
    }
    const first = results[0];
    if (first?.status === "rejected") {
      expect(String(first.reason)).not.toContain("provider exploded");
    }
  });

  test("a stale generation does not overwrite a newer cached token", async () => {
    let calls = 0;
    const credentials = new SingleFlightCredentials(async () => {
      calls += 1;
      const mine = calls;
      await new Promise((resolve) => setTimeout(resolve, mine === 1 ? 15 : 1));
      return `token-${mine}`;
    });
    const generation = credentials.generationId;
    const stale = credentials.get();
    credentials.invalidate(generation);
    const fresh = await credentials.get();
    await stale;

    expect(await credentials.get()).toBe(fresh);
  });
});

describe("chaos: request integrity under load", () => {
  test("each retry re-sends the same target and body", async () => {
    server.enqueue(outageBehavior(503), outageBehavior(502), jsonBehavior({ OperationId: "op-2" }));
    const body: RenewDomainRequest = { DomainName: "a.example", CurrentExpiryYear: 2031 };

    await client({ maxRetries: 2 }).renewDomain(body);

    expect(server.requests).toHaveLength(3);
    const targets = new Set(server.requests.map((r) => r.target));
    const bodies = new Set(server.requests.map((r) => r.body));
    expect(targets).toEqual(new Set(["Route53Domains_v20140515.RenewDomain"]));
    expect(bodies.size).toBe(1);
  });

  test("pagination parameters survive a retry", async () => {
    server.enqueue(outageBehavior(504), jsonBehavior({ NextPageMarker: "p2" }));

    await client({ maxRetries: 1 }).listOperations({ Marker: "p1", MaxItems: 3 });

    expect(server.hits).toBe(2);
    for (const request of server.requests) {
      const url = new URL(request.url);
      expect(url.searchParams.get("Marker")).toBe("p1");
      expect(url.searchParams.get("MaxItems")).toBe("3");
    }
  });
});
