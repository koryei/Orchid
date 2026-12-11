import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import {
  ApiError,
  MacieClient,
  parseRetryAfter,
  type FetchLike,
} from "../src/client";
import { startMockServer, type MockServer } from "./support/mock-server";

const bucketArn = "arn:aws:s3:::example-bucket";

let server: MockServer;

beforeEach(() => {
  server = startMockServer();
});

afterEach(() => {
  server.stop();
});

function client(extra: Partial<ConstructorParameters<typeof MacieClient>[0]> = {}): MacieClient {
  return new MacieClient({
    baseUrl: server.baseUrl,
    maxRetries: 3,
    baseDelayMs: 1,
    maxRetryDelayMs: 50,
    timeoutMs: 150,
    ...extra,
  });
}

describe("chaos: rate limiting", () => {
  test("429 with Retry-After seconds backs off then succeeds", async () => {
    server.push(
      { kind: "json", status: 429, body: { message: "slow down" }, headers: { "Retry-After": "0" } },
      { kind: "json", status: 200, body: { status: "ENABLED" } }
    );
    const result = await client().getMacieSession();
    expect(result.status).toBe("ENABLED");
    expect(server.hits("/macie")).toHaveLength(2);
  });

  test("429 without Retry-After uses exponential backoff", async () => {
    server.push(
      { kind: "json", status: 429, body: {} },
      { kind: "json", status: 429, body: {} },
      { kind: "json", status: 200, body: { invitationsCount: 2 } }
    );
    const result = await client().getInvitationsCount();
    expect(result.invitationsCount).toBe(2);
    const [first, second, third] = server.hits("/invitations/count");
    const gap1 = (second?.at ?? 0) - (first?.at ?? 0);
    const gap2 = (third?.at ?? 0) - (second?.at ?? 0);
    expect(gap2).toBeGreaterThanOrEqual(gap1 - 2);
  });

  test("a hostile Retry-After is capped by maxRetryDelayMs", async () => {
    server.push(
      { kind: "json", status: 429, body: {}, headers: { "Retry-After": "86400" } },
      { kind: "json", status: 200, body: { status: "ENABLED" } }
    );
    const started = Date.now();
    await client({ maxRetryDelayMs: 20 }).getMacieSession();
    expect(Date.now() - started).toBeLessThan(1_000);
    expect(server.hits("/macie")).toHaveLength(2);
  });

  test("exhausted 429 retries surface ApiError with the response body", async () => {
    for (let index = 0; index < 3; index += 1) {
      server.push({ kind: "json", status: 429, body: { message: "throttled" } });
    }
    const error = await client({ maxRetries: 2 }).getMacieSession().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "throttled" });
    }
    expect(server.hits("/macie")).toHaveLength(3);
  });

  test("parseRetryAfter understands seconds, HTTP dates and garbage", () => {
    const now = Date.parse("Wed, 21 Oct 2015 07:28:00 GMT");
    expect(parseRetryAfter("2", now)).toBe(2000);
    expect(parseRetryAfter(" 0.5 ", now)).toBe(500);
    expect(parseRetryAfter("Wed, 21 Oct 2015 07:28:10 GMT", now)).toBe(10_000);
    expect(parseRetryAfter("not-a-date", now)).toBeUndefined();
    expect(parseRetryAfter("", now)).toBeUndefined();
    expect(parseRetryAfter(null, now)).toBeUndefined();
    expect(parseRetryAfter("Wed, 21 Oct 2015 07:00:00 GMT", now)).toBe(0);
  });
});

describe("chaos: transient outages", () => {
  test("502, 503 then 504 are retried until success", async () => {
    server.push(
      { kind: "json", status: 502, body: { message: "bad gateway" } },
      { kind: "json", status: 503, body: { message: "unavailable" } },
      { kind: "json", status: 504, body: { message: "gateway timeout" } },
      { kind: "json", status: 200, body: { status: "ENABLED" } }
    );
    const result = await client({ maxRetries: 4 }).getMacieSession();
    expect(result.status).toBe("ENABLED");
    expect(server.hits("/macie")).toHaveLength(4);
  });

  test("500 is retried and then reported", async () => {
    server.push(
      { kind: "json", status: 500, body: { message: "boom" } },
      { kind: "json", status: 200, body: { status: "PAUSED" } }
    );
    await expect(client().updateMacieSession({ status: "PAUSED" })).resolves.toEqual({
      status: "PAUSED",
    });
    expect(server.hits("/macie")[0]?.method).toBe("PATCH");
  });

  test("a custom retryOn predicate can retry a 409 conflict", async () => {
    server.push(
      { kind: "json", status: 409, body: { message: "conflict" } },
      { kind: "json", status: 200, body: { ok: true } }
    );
    const result = await client({
      maxRetries: 2,
      retryOn: (status, attempt) => status === 409 && attempt < 1,
    }).getMacieSession();
    expect(result.ok).toBe(true);
    expect(server.hits("/macie")).toHaveLength(2);
  });

  test("a transport exception is retried before succeeding", async () => {
    let attempts = 0;
    const flaky: FetchLike = async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("socket hang up");
      }
      return new Response('{"status":"ENABLED"}', {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };
    const result = await client({ fetch: flaky }).getMacieSession();
    expect(result.status).toBe("ENABLED");
    expect(attempts).toBe(2);
  });

  test("persistent transport failures end in a redacted Error", async () => {
    const broken: FetchLike = async () => {
      throw new Error("proxy refused: Authorization: Bearer sk-live-SECRET-1");
    };
    const error = await client({ fetch: broken, maxRetries: 1 })
      .getMacieSession()
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(error instanceof ApiError).toBe(false);
    if (error instanceof Error) {
      expect(error.message).toContain("proxy refused");
      expect(error.message).not.toContain("sk-live-SECRET-1");
    }
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging response is aborted by the per-attempt timeout", async () => {
    server.push({ kind: "hang", ms: 400 }, { kind: "hang", ms: 400 });
    const started = Date.now();
    const error = await client({ timeoutMs: 60, maxRetries: 1 })
      .getMacieSession()
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("timed out after 60ms");
    }
    expect(Date.now() - started).toBeLessThan(1_000);
    expect(server.hits("/macie")).toHaveLength(2);
  });

  test("a hang followed by a fast reply recovers on the retry", async () => {
    server.push({ kind: "hang", ms: 400 }, { kind: "json", status: 200, body: { ok: 1 } });
    const result = await client({ timeoutMs: 60, maxRetries: 1 }).getMacieSession();
    expect(result.ok).toBe(1);
  });

  test("a caller AbortSignal stops the request without retrying", async () => {
    server.push({ kind: "hang", ms: 400 }, { kind: "json", status: 200, body: { ok: 1 } });
    const controller = new AbortController();
    const pending = client({ timeoutMs: 5_000, maxRetries: 2 }).getMacieSession({
      signal: controller.signal,
    });
    setTimeout(() => controller.abort(), 30);
    const error = await pending.catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("aborted");
    }
    expect(server.pending).toBe(1);
  });

  test("an already aborted signal refuses to issue a request", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(client().getMacieSession({ signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
    expect(server.hits("/macie")).toHaveLength(0);
  });
});

describe("chaos: malformed payloads", () => {
  test("malformed JSON on a 200 collapses to the empty object envelope", async () => {
    server.push({ kind: "text", status: 200, body: '{"broken": ' });
    const result = await client().getMacieSession();
    expect(result).toEqual({});
  });

  test("malformed JSON on an error keeps the raw text in the ApiError body", async () => {
    server.push({ kind: "text", status: 400, body: "<html>bad request</html>" });
    const error = await client().getMacieSession().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<html>bad request</html>");
    }
  });

  test("an empty 204 resolves to an empty object", async () => {
    server.push({ kind: "empty", status: 204 });
    await expect(client().deleteMember({ id: "m-1" })).resolves.toEqual({});
    expect(server.hits("/members/m-1")[0]?.method).toBe("DELETE");
  });

  test("a JSON array reply is wrapped in an items envelope", async () => {
    server.push({ kind: "json", status: 200, body: [1, 2, 3] });
    const result = await client().getMacieSession();
    expect(result).toEqual({ items: [1, 2, 3] });
  });

  test("a JSON null reply resolves to an empty object", async () => {
    server.push({ kind: "json", status: 200, body: null });
    await expect(client().getMacieSession()).resolves.toEqual({});
  });

  test("a truncated stream body surfaces as a transport error", async () => {
    const fetchImpl: FetchLike = async () =>
      new Response(
        new ReadableStream<Uint8Array>({
          pull(controller) {
            controller.enqueue(new TextEncoder().encode('{"partial":'));
            controller.error(new Error("stream truncated"));
          },
        }),
        { status: 200 }
      );
    const failing = new MacieClient({ baseUrl: server.baseUrl, fetch: fetchImpl, maxRetries: 0 });
    const error = await failing.getMacieSession().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("stream truncated");
    }
  });

  test("the resource ARN round-trips through the path segment encoder", async () => {
    server.push({ kind: "empty", status: 204 });
    await client().tagResource({ resourceArn: bucketArn }, { tags: { team: "sec" } });
    const [hit] = server.hits(`/tags/${encodeURIComponent(bucketArn)}`);
    expect(hit?.method).toBe("POST");
    expect(JSON.parse(hit?.body ?? "{}")).toEqual({ tags: { team: "sec" } });
  });
});
