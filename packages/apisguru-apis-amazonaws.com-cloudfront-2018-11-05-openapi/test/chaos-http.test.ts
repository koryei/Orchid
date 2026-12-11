import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { CloudFrontApiError } from "../src/client";
import {
  OK,
  capture,
  clientFor,
  createMockServer,
  sleep,
  textReply,
  type MockServer,
} from "./mock-server";

let mock: MockServer;

beforeAll(() => {
  mock = createMockServer();
});

afterAll(() => {
  mock.stop();
});

describe("chaos: 429 rate limiting", () => {
  test("retries a 429 honouring Retry-After and then succeeds", async () => {
    mock.script([textReply(429, "slow down", { "Retry-After": "0" }), OK]);
    const client = clientFor(mock, { maxRetries: 2 });

    const res = await client.getDistribution("E1");

    expect(res).toBe("<Distribution/>");
    expect(mock.hits()).toBe(2);
  });

  test("surfaces the final 429 as CloudFrontApiError once retries run out", async () => {
    mock.script([textReply(429, "throttled", { "Retry-After": "0" })]);
    const client = clientFor(mock, { maxRetries: 1 });

    const error = await capture(client.listDistributions());

    expect(error).toBeInstanceOf(CloudFrontApiError);
    expect((error as CloudFrontApiError).status).toBe(429);
    expect(mock.hits()).toBe(2);
  });

  test("caps a hostile Retry-After value so the backoff stays bounded", async () => {
    mock.script([textReply(429, "throttled", { "Retry-After": "99999" }), OK]);
    const client = clientFor(mock, { maxRetries: 1 });

    const started = Date.now();
    await client.getDistribution("E1");
    const elapsed = Date.now() - started;

    expect(mock.hits()).toBe(2);
    expect(elapsed).toBeLessThan(4000);
  });

  test("ignores a non-numeric Retry-After and falls back to linear backoff", async () => {
    mock.script([textReply(429, "throttled", { "Retry-After": "later" }), OK]);
    const client = clientFor(mock, { maxRetries: 1 });

    await client.getDistribution("E1");

    expect(mock.hits()).toBe(2);
  });
});

describe("chaos: transient outages", () => {
  for (const status of [500, 502, 503, 504]) {
    test(`retries a ${status} and recovers on the next attempt`, async () => {
      mock.script([textReply(status, "upstream down"), OK]);
      const client = clientFor(mock, { maxRetries: 2 });

      const res = await client.getDistribution("E1");

      expect(res).toBe("<Distribution/>");
      expect(mock.hits()).toBe(2);
    });
  }

  test("gives up after maxRetries on a persistent 503", async () => {
    mock.script([textReply(503, "unavailable")]);
    const client = clientFor(mock, { maxRetries: 2 });

    const error = await capture(client.getDistribution("E1"));

    expect(error).toBeInstanceOf(CloudFrontApiError);
    expect((error as CloudFrontApiError).status).toBe(503);
    expect(mock.hits()).toBe(3);
  });

  test("does not retry a non-retryable 404", async () => {
    mock.script([textReply(404, "<Error>missing</Error>")]);
    const client = clientFor(mock, { maxRetries: 3 });

    const error = await capture(client.getDistribution("missing"));

    expect(error).toBeInstanceOf(CloudFrontApiError);
    expect((error as CloudFrontApiError).status).toBe(404);
    expect(mock.hits()).toBe(1);
  });

  test("a 400 body is preserved verbatim on the error", async () => {
    mock.script([textReply(400, "<Error><Code>InvalidArgument</Code></Error>")]);
    const client = clientFor(mock);

    const error = await capture(client.createDistribution({ DistributionConfig: {} }));

    expect((error as CloudFrontApiError).body).toBe(
      "<Error><Code>InvalidArgument</Code></Error>"
    );
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging response once the timeout elapses", async () => {
    mock.script([{ kind: "hang", ms: 500 }]);
    const client = clientFor(mock, { timeoutMs: 25, maxRetries: 0 });

    const started = Date.now();
    const error = await capture(client.getDistribution("E1"));

    expect(error).toBeInstanceOf(Error);
    expect(Date.now() - started).toBeLessThan(400);
  });

  test("retries a timeout and succeeds when the script recovers", async () => {
    mock.script([{ kind: "hang", ms: 500 }, OK]);
    const client = clientFor(mock, { timeoutMs: 25, maxRetries: 1 });

    const res = await client.getDistribution("E1");

    expect(res).toBe("<Distribution/>");
    expect(mock.hits()).toBe(2);
  });

  test("an external abort signal cancels an in-flight request", async () => {
    mock.script([{ kind: "hang", ms: 500 }]);
    const controller = new AbortController();
    const client = clientFor(mock, { signal: controller.signal, maxRetries: 0, timeoutMs: 1000 });

    const pending = client.listDistributions();
    setTimeout(() => controller.abort(), 10);

    expect(await capture(pending)).toBeInstanceOf(Error);
  });

  test("a per-request abort signal overrides the client signal", async () => {
    mock.script([{ kind: "hang", ms: 500 }]);
    const controller = new AbortController();
    const client = clientFor(mock, { maxRetries: 0, timeoutMs: 1000 });

    const pending = client.getDistribution("E1", { signal: controller.signal });
    setTimeout(() => controller.abort(), 10);

    expect(await capture(pending)).toBeInstanceOf(Error);
  });

  test("does not leave a dangling timer after a successful request", async () => {
    mock.script([OK]);
    const client = clientFor(mock, { timeoutMs: 10_000 });

    await client.getDistribution("E1");
    await sleep(20);

    expect(mock.hits()).toBe(1);
  });
});

describe("chaos: malformed and empty bodies", () => {
  test("returns malformed XML untouched for the caller to parse", async () => {
    mock.script([textReply(200, "<Distribution><broken>")]);
    const client = clientFor(mock);

    expect(await client.getDistribution("E1")).toBe("<Distribution><broken>");
  });

  test("returns an empty 200 body as an empty string", async () => {
    mock.script([textReply(200, "")]);
    const client = clientFor(mock);

    expect(await client.listDistributions()).toBe("");
  });

  test("treats an empty 204 as success with no body", async () => {
    mock.script([{ kind: "empty", status: 204 }]);
    const client = clientFor(mock);

    expect(await client.deleteDistribution("E1", "etag-1")).toBe("");
    expect(mock.hits()).toBe(1);
  });

  test("rejects a body stream that errors mid-read", async () => {
    mock.script([{ kind: "truncated", status: 200 }]);
    const client = clientFor(mock, { maxRetries: 0 });

    expect(await capture(client.getDistribution("E1"))).toBeInstanceOf(Error);
  });

  test("keeps the error body when a 500 also returns malformed XML", async () => {
    mock.script([textReply(500, "<Error><unclosed>")]);
    const client = clientFor(mock, { maxRetries: 0 });

    const error = await capture(client.getDistribution("E1"));

    expect((error as CloudFrontApiError).status).toBe(500);
    expect((error as CloudFrontApiError).body).toBe("<Error><unclosed>");
  });
});
