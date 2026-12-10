import { describe, expect, test } from "bun:test";
import {
  RdsAbortError,
  RdsApiError,
  RdsClient,
  RdsTimeoutError,
  parseRetryAfter,
  type RdsClientConfig,
  type TokenSource,
} from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

interface MockResponse {
  status: number;
  body: string | null;
  headers?: Record<string, string>;
}

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function statefulFetch(
  script: (call: number, init: RequestInit | undefined) => MockResponse | Error
): { fetchImpl: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const step = script(calls.length - 1, init);
    if (step instanceof Error) {
      throw step;
    }
    return new Response(step.body, {
      status: step.status,
      headers: { "Content-Type": "text/xml", ...step.headers },
    });
  };
  return { fetchImpl: fetchImpl as typeof globalThis.fetch, calls };
}

function hangingFetch(): { fetchImpl: typeof globalThis.fetch; counts: { calls: number } } {
  const counts = { calls: 0 };
  const fetchImpl = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    counts.calls += 1;
    return new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => {
        reject(new DOMException("aborted", "AbortError"));
      });
    });
  };
  return { fetchImpl: fetchImpl as typeof globalThis.fetch, counts };
}

function chaosClient(
  fetchImpl: typeof globalThis.fetch,
  config: Omit<RdsClientConfig, "fetch"> = {}
): RdsClient {
  return new RdsClient({
    region: "us-east-1",
    fetch: fetchImpl,
    maxRetries: 0,
    timeoutMs: 50,
    baseDelayMs: 1,
    maxDelayMs: 5,
    ...config,
  });
}

const THROTTLE_XML =
  "<ErrorResponse><Error><Code>Throttling</Code><Message>slow down</Message></Error></ErrorResponse>";

const UNAVAILABLE_XML =
  "<ErrorResponse><Error><Code>ServiceUnavailable</Code><Message>retry</Message></Error></ErrorResponse>";

const OK_XML =
  "<DescribeDBInstancesResponse><DescribeDBInstancesResult/></DescribeDBInstancesResponse>";

const EXPIRED_XML =
  "<ErrorResponse><Error><Code>ExpiredToken</Code><Message>expired</Message></Error></ErrorResponse>";

class StatefulTokenSource implements TokenSource {
  private generationValue = 0;
  private token = "token-0";
  private inflight: Promise<string> | null = null;
  refreshCalls = 0;
  issued: string[] = ["token-0"];

  generation(): number {
    return this.generationValue;
  }

  async getToken(): Promise<string> {
    return this.token;
  }

  async refreshIfStale(seenGeneration: number): Promise<string> {
    if (this.generationValue !== seenGeneration) {
      return this.token;
    }
    if (this.inflight !== null) {
      return this.inflight;
    }
    this.refreshCalls += 1;
    const pending = (async (): Promise<string> => {
      await new Promise((resolve) => setTimeout(resolve, 5));
      this.generationValue += 1;
      this.token = `token-${this.generationValue}`;
      this.issued.push(this.token);
      this.inflight = null;
      return this.token;
    })();
    this.inflight = pending;
    return pending;
  }
}

describe("parseRetryAfter", () => {
  test("parses delay-seconds into milliseconds", () => {
    expect(parseRetryAfter("2")).toBe(2000);
    expect(parseRetryAfter("0.5")).toBe(500);
    expect(parseRetryAfter(" 3 ")).toBe(3000);
  });

  test("parses an HTTP-date relative to now", () => {
    const now = Date.parse("Wed, 21 Oct 2026 07:28:00 GMT");
    expect(parseRetryAfter("Wed, 21 Oct 2026 07:28:10 GMT", now)).toBe(10_000);
  });

  test("ignores past HTTP-dates, zero delays and malformed values", () => {
    const now = Date.parse("Wed, 21 Oct 2026 07:28:00 GMT");
    expect(parseRetryAfter("Wed, 21 Oct 2026 07:27:00 GMT", now)).toBeUndefined();
    expect(parseRetryAfter("0")).toBeUndefined();
    expect(parseRetryAfter("soon-ish")).toBeUndefined();
    expect(parseRetryAfter("")).toBeUndefined();
    expect(parseRetryAfter(null)).toBeUndefined();
  });
});

describe("rate limiting and transient outages", () => {
  test("429 with Retry-After backs off and then succeeds", async () => {
    const mock = statefulFetch((call) =>
      call === 0
        ? { status: 429, body: THROTTLE_XML, headers: { "Retry-After": "0.02" } }
        : { status: 200, body: OK_XML }
    );
    const client = chaosClient(mock.fetchImpl, { maxRetries: 1 });
    const started = Date.now();
    const result = await client.describeDBInstances();
    const elapsed = Date.now() - started;
    expect(result.status).toBe(200);
    expect(mock.calls.length).toBe(2);
    expect(elapsed).toBeGreaterThanOrEqual(15);
  });

  test("429 exhausted surfaces RdsApiError with the AWS error code", async () => {
    const mock = statefulFetch(() => ({
      status: 429,
      body: THROTTLE_XML,
      headers: { "Retry-After": "0" },
    }));
    const client = chaosClient(mock.fetchImpl, { maxRetries: 1 });
    let caught: unknown;
    try {
      await client.describeDBInstances();
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(RdsApiError);
    const apiError = caught as RdsApiError;
    expect(apiError.status).toBe(429);
    expect(apiError.code).toBe("Throttling");
    expect(mock.calls.length).toBe(2);
  });

  test("502 transient outage is retried and then succeeds", async () => {
    const mock = statefulFetch((call) =>
      call === 0 ? { status: 502, body: UNAVAILABLE_XML } : { status: 200, body: OK_XML }
    );
    const client = chaosClient(mock.fetchImpl, { maxRetries: 2 });
    const result = await client.describeDBInstances();
    expect(result.status).toBe(200);
    expect(mock.calls.length).toBe(2);
  });

  test("503 then 504 are retried before a 200", async () => {
    const mock = statefulFetch((call) => {
      if (call === 0) {
        return { status: 503, body: UNAVAILABLE_XML };
      }
      if (call === 1) {
        return {
          status: 504,
          body: "<ErrorResponse><Error><Code>InternalFailure</Code></Error></ErrorResponse>",
        };
      }
      return { status: 200, body: OK_XML };
    });
    const client = chaosClient(mock.fetchImpl, { maxRetries: 2 });
    const result = await client.describeDBInstances();
    expect(result.status).toBe(200);
    expect(mock.calls.length).toBe(3);
  });

  test("500 with an InternalFailure code in the body is retried", async () => {
    const mock = statefulFetch((call) =>
      call === 0
        ? {
            status: 500,
            body: "<ErrorResponse><Error><Code>InternalFailure</Code></Error></ErrorResponse>",
          }
        : { status: 200, body: OK_XML }
    );
    const client = chaosClient(mock.fetchImpl, { maxRetries: 1 });
    await client.describeDBInstances();
    expect(mock.calls.length).toBe(2);
  });

  test("non-retryable 400 fails immediately without retrying", async () => {
    const mock = statefulFetch(() => ({
      status: 400,
      body: "<ErrorResponse><Error><Code>InvalidParameterValue</Code><Message>bad</Message></Error></ErrorResponse>",
    }));
    const client = chaosClient(mock.fetchImpl, { maxRetries: 3 });
    let caught: unknown;
    try {
      await client.describeDBInstances();
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(RdsApiError);
    expect((caught as RdsApiError).code).toBe("InvalidParameterValue");
    expect(mock.calls.length).toBe(1);
  });

  test("network failure is retried and then succeeds", async () => {
    const mock = statefulFetch((call) =>
      call === 0 ? new TypeError("fetch failed") : { status: 200, body: OK_XML }
    );
    const client = chaosClient(mock.fetchImpl, { maxRetries: 1 });
    const result = await client.describeDBInstances();
    expect(result.status).toBe(200);
    expect(mock.calls.length).toBe(2);
  });

  test("network failure exhausted rethrows the transport error", async () => {
    const mock = statefulFetch(() => new TypeError("fetch failed"));
    const client = chaosClient(mock.fetchImpl, { maxRetries: 1 });
    await expect(client.describeDBInstances()).rejects.toThrow(/fetch failed/);
    expect(mock.calls.length).toBe(2);
  });

  test("exponential backoff is capped by maxDelayMs", async () => {
    const mock = statefulFetch(() => ({ status: 503, body: UNAVAILABLE_XML }));
    const client = chaosClient(mock.fetchImpl, {
      maxRetries: 2,
      baseDelayMs: 500,
      maxDelayMs: 5,
    });
    const started = Date.now();
    await expect(client.describeDBInstances()).rejects.toBeInstanceOf(RdsApiError);
    const elapsed = Date.now() - started;
    expect(mock.calls.length).toBe(3);
    expect(elapsed).toBeLessThan(300);
  });
});

describe("timeouts and aborts", () => {
  test("a hanging request is aborted by the timeout and throws RdsTimeoutError", async () => {
    const hanging = hangingFetch();
    const client = chaosClient(hanging.fetchImpl, { timeoutMs: 10, maxRetries: 0 });
    await expect(client.describeDBInstances()).rejects.toBeInstanceOf(RdsTimeoutError);
    expect(hanging.counts.calls).toBe(1);
  });

  test("timeouts are retried up to maxRetries", async () => {
    const hanging = hangingFetch();
    const client = chaosClient(hanging.fetchImpl, { timeoutMs: 5, maxRetries: 2 });
    await expect(client.describeDBInstances()).rejects.toBeInstanceOf(RdsTimeoutError);
    expect(hanging.counts.calls).toBe(3);
  });

  test("caller abort short-circuits retries with RdsAbortError", async () => {
    const hanging = hangingFetch();
    const controller = new AbortController();
    const client = chaosClient(hanging.fetchImpl, { timeoutMs: 1000, maxRetries: 3 });
    const pending = client.describeDBInstances({}, { signal: controller.signal });
    setTimeout(() => controller.abort(), 5);
    await expect(pending).rejects.toBeInstanceOf(RdsAbortError);
    expect(hanging.counts.calls).toBe(1);
  });

  test("an already-aborted signal sends no request at all", async () => {
    const mock = statefulFetch(() => ({ status: 200, body: OK_XML }));
    const controller = new AbortController();
    controller.abort();
    const client = chaosClient(mock.fetchImpl, { maxRetries: 3 });
    await expect(
      client.describeDBInstances({}, { signal: controller.signal })
    ).rejects.toBeInstanceOf(RdsAbortError);
    expect(mock.calls.length).toBe(0);
  });
});

describe("malformed and empty payloads", () => {
  test("malformed JSON resolves with the raw text as data", async () => {
    const mock = statefulFetch(() => ({
      status: 200,
      body: '{"broken": ',
      headers: { "Content-Type": "application/json" },
    }));
    const client = chaosClient(mock.fetchImpl);
    const result = await client.describeDBInstances();
    expect(result.data).toBe('{"broken": ');
    expect(result.text).toBe('{"broken": ');
  });

  test("valid JSON is parsed into data", async () => {
    const mock = statefulFetch(() => ({
      status: 200,
      body: '{"DBInstances":[]}',
      headers: { "Content-Type": "application/json" },
    }));
    const client = chaosClient(mock.fetchImpl);
    const result = await client.describeDBInstances();
    expect(result.data).toEqual({ DBInstances: [] });
  });

  test("an empty 204 response yields empty text and undefined data", async () => {
    const mock = statefulFetch(() => ({ status: 204, body: null }));
    const client = chaosClient(mock.fetchImpl);
    const result = await client.deleteDBInstance({ DBInstanceIdentifier: "db-1" });
    expect(result.status).toBe(204);
    expect(result.text).toBe("");
    expect(result.data).toBeUndefined();
  });

  test("POST retries keep the method and the form-encoded body", async () => {
    const mock = statefulFetch((call) =>
      call === 0 ? { status: 503, body: UNAVAILABLE_XML } : { status: 200, body: OK_XML }
    );
    const client = chaosClient(mock.fetchImpl, { maxRetries: 1 });
    await client.invoke(
      "POST",
      "CreateDBSnapshot",
      { DBInstanceIdentifier: "db-1", DBSnapshotIdentifier: "snap-1", Tags: ["env", "prod"] },
      { method: "POST" }
    );
    expect(mock.calls.length).toBe(2);
    for (const call of mock.calls) {
      expect(call.method).toBe("POST");
      expect(call.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
      const form = new URLSearchParams(call.body ?? "");
      expect(form.get("DBInstanceIdentifier")).toBe("db-1");
      expect(form.getAll("Tags.member.1")).toEqual(["env"]);
      expect(form.getAll("Tags.member.2")).toEqual(["prod"]);
    }
  });
});

describe("OAuth refresh races", () => {
  function tokenAwareServer(tokens: StatefulTokenSource): {
    fetchImpl: typeof globalThis.fetch;
    calls: RecordedCall[];
  } {
    return statefulFetch((_call, init) => {
      const header = new Headers(init?.headers).get("Authorization");
      const current = tokens.issued[tokens.issued.length - 1];
      if (header !== `Bearer ${current}` || current === "token-0") {
        return { status: 401, body: EXPIRED_XML };
      }
      return { status: 200, body: OK_XML };
    });
  }

  test("concurrent 401s trigger exactly one single-flight refresh", async () => {
    const tokens = new StatefulTokenSource();
    const server = tokenAwareServer(tokens);
    const client = chaosClient(server.fetchImpl, { maxRetries: 2, tokens });
    const results = await Promise.all(
      Array.from({ length: 6 }, () => client.describeDBInstances())
    );
    expect(results.every((result) => result.status === 200)).toBe(true);
    expect(tokens.refreshCalls).toBe(1);
    expect(tokens.generation()).toBe(1);
  });

  test("the refreshed bearer token is sent on the retried request", async () => {
    const tokens = new StatefulTokenSource();
    const server = tokenAwareServer(tokens);
    const client = chaosClient(server.fetchImpl, { maxRetries: 2, tokens });
    await client.describeDBInstances();
    const auths = server.calls.map((call) => call.headers.get("Authorization"));
    expect(auths[0]).toBe("Bearer token-0");
    expect(auths[auths.length - 1]).toBe("Bearer token-1");
  });

  test("a caller that saw a newer generation does not refresh again", async () => {
    const tokens = new StatefulTokenSource();
    await tokens.refreshIfStale(0);
    const token = await tokens.refreshIfStale(0);
    expect(token).toBe("token-1");
    expect(tokens.refreshCalls).toBe(1);
  });

  test("401 without a token source is a fatal RdsApiError with no retry", async () => {
    const mock = statefulFetch(() => ({ status: 401, body: EXPIRED_XML }));
    const client = chaosClient(mock.fetchImpl, { maxRetries: 3 });
    let caught: unknown;
    try {
      await client.describeDBInstances();
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(RdsApiError);
    expect((caught as RdsApiError).status).toBe(401);
    expect(mock.calls.length).toBe(1);
  });

  test("no Authorization header is sent when no token source is configured", async () => {
    const mock = statefulFetch(() => ({ status: 200, body: OK_XML }));
    const client = chaosClient(mock.fetchImpl);
    await client.describeDBInstances();
    expect(mock.calls[0]?.headers.get("Authorization")).toBeNull();
  });
});

describe("MCP dispatch under chaos", () => {
  test("an MCP tool handler survives a 429 and returns the SDK result", async () => {
    const mock = statefulFetch((call) =>
      call === 0
        ? { status: 429, body: THROTTLE_XML, headers: { "Retry-After": "0" } }
        : { status: 200, body: OK_XML }
    );
    const client = chaosClient(mock.fetchImpl, { maxRetries: 1 });
    const tool = MCP_TOOLS.find((entry) => entry.name === "GET_DescribeDBInstances");
    expect(tool).toBeDefined();
    const result = (await tool?.handler({ MaxRecords: 20 }, client)) as { status: number };
    expect(result.status).toBe(200);
    expect(mock.calls.length).toBe(2);
  });

  test("MCP schemas reject non-finite numbers, wrong types and unknown fields", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "GET_DescribeDBInstances");
    expect(tool?.inputSchema.safeParse({ MaxRecords: Number.POSITIVE_INFINITY }).success).toBe(
      false
    );
    expect(tool?.inputSchema.safeParse({ MaxRecords: "20" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ Nope: 1 }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ MaxRecords: 20 }).success).toBe(true);
  });

  test("MCP POST tools forward list parameters as member entries", async () => {
    const mock = statefulFetch(() => ({ status: 200, body: OK_XML }));
    const client = chaosClient(mock.fetchImpl);
    const tool = MCP_TOOLS.find((entry) => entry.name === "POST_CreateDBSnapshot");
    expect(tool).toBeDefined();
    await tool?.handler(
      { DBInstanceIdentifier: "db-1", DBSnapshotIdentifier: "snap-1", Tags: ["env", "prod"] },
      client
    );
    const form = new URLSearchParams(mock.calls[0]?.body ?? "");
    expect(form.getAll("Tags.member.1")).toEqual(["env"]);
    expect(form.getAll("Tags.member.2")).toEqual(["prod"]);
  });
});
