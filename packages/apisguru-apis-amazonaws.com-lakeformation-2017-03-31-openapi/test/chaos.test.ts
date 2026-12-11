import { afterEach, describe, expect, test } from "bun:test";
import { LakeFormationApiError, LakeFormationClient } from "../src/client";
import { startMockServer, type MockBehaviour, type MockServer } from "./mock-server";

const QUERY_ID = "a1b2c3d4-e5f6-7890-abcd-ef1234567890";
const TRANSACTION = "txn-1a2b3c";

let server: MockServer | null = null;

function serve(script: MockBehaviour[] = [], fallback?: MockBehaviour): MockServer {
  server = fallback === undefined ? startMockServer(script) : startMockServer(script, fallback);
  return server;
}

function clientFor(
  mock: MockServer,
  config: Partial<ConstructorParameters<typeof LakeFormationClient>[0]> = {}
): LakeFormationClient {
  return new LakeFormationClient({
    baseUrl: mock.baseUrl,
    timeoutMs: 2_000,
    maxRetries: 2,
    ...config,
  });
}

afterEach(() => {
  server?.stop();
  server = null;
});

describe("chaos: rate limiting", () => {
  test("recovers from a 429 that carries Retry-After", async () => {
    const mock = serve([
      { kind: "text", body: "throttled", status: 429, headers: { "Retry-After": "0" } },
      { kind: "json", body: { State: "FINISHED" } },
    ]);
    const client = clientFor(mock);

    const res = await client.getQueryState({ QueryId: QUERY_ID });

    expect(res.State).toBe("FINISHED");
    expect(mock.requests).toHaveLength(2);
    expect(mock.requests[1]?.target).toBe("AWSLakeFormation.GetQueryState");
  });

  test("waits for the Retry-After second that the server asked for", async () => {
    const mock = serve([
      { kind: "json", body: { message: "slow down" }, status: 429, headers: { "Retry-After": "1" } },
      { kind: "json", body: { State: "RUNNING" } },
    ]);
    const client = clientFor(mock);

    const started = Date.now();
    await client.getQueryState({ QueryId: QUERY_ID });

    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("reads retryAfterSeconds from an AWS throttling body when the header is absent", async () => {
    const mock = serve([
      { kind: "json", body: { __type: "ThrottlingException", retryAfterSeconds: 1 }, status: 429 },
      { kind: "json", body: { State: "RUNNING" } },
    ]);
    const client = clientFor(mock);

    const started = Date.now();
    await client.getQueryState({ QueryId: QUERY_ID });

    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("surfaces a persistent 429 as an API error after the retry budget", async () => {
    const mock = serve([], {
      kind: "json",
      body: { __type: "ThrottlingException" },
      status: 429,
      headers: { "Retry-After": "0" },
    });
    const client = clientFor(mock, { maxRetries: 2 });

    await expect(client.listResources({})).rejects.toBeInstanceOf(LakeFormationApiError);
    expect(mock.requests).toHaveLength(3);
  });

  test("does not retry a non-retryable 400", async () => {
    const mock = serve([], {
      kind: "json",
      body: { __type: "InvalidInputException" },
      status: 400,
    });

    await expect(clientFor(mock).startTransaction({})).rejects.toBeInstanceOf(
      LakeFormationApiError
    );
    expect(mock.requests).toHaveLength(1);
  });
});

describe("chaos: transient outages", () => {
  test("retries a 502 gateway error and then succeeds", async () => {
    const mock = serve([
      { kind: "text", body: "bad gateway", status: 502 },
      { kind: "json", body: { TransactionId: TRANSACTION } },
    ]);

    const res = await clientFor(mock).startTransaction({});

    expect(res.TransactionId).toBe(TRANSACTION);
    expect(mock.requests).toHaveLength(2);
  });

  test("retries a 503 service unavailable and then succeeds", async () => {
    const mock = serve([
      { kind: "text", body: "unavailable", status: 503 },
      { kind: "json", body: { TransactionStatus: "COMMITTED" } },
    ]);

    const res = await clientFor(mock).commitTransaction({ TransactionId: TRANSACTION });

    expect(res.TransactionStatus).toBe("COMMITTED");
    expect(mock.requests).toHaveLength(2);
  });

  test("retries a 504 gateway timeout and then succeeds", async () => {
    const mock = serve([
      { kind: "text", body: "timeout", status: 504 },
      { kind: "json", body: { ResourceArn: "arn:aws:s3:::bucket" } },
    ]);

    const res = await clientFor(mock).describeResource({ ResourceArn: "arn:aws:s3:::bucket" });

    expect(res.ResourceArn).toBe("arn:aws:s3:::bucket");
    expect(mock.requests).toHaveLength(2);
  });

  test("gives up after a 500 storm exhausts maxRetries", async () => {
    const mock = serve([], { kind: "text", body: "boom", status: 500 });
    const client = clientFor(mock, { maxRetries: 3 });

    const error = await client.getDataLakeSettings({}).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(LakeFormationApiError);
    expect((error as LakeFormationApiError).status).toBe(500);
    expect(mock.requests).toHaveLength(4);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("times out a hanging server and reports the timeout", async () => {
    const mock = serve([], { kind: "hang", ms: 1_500 });
    const client = clientFor(mock, { timeoutMs: 50, maxRetries: 0 });

    const error = await client.getWorkUnits({ QueryId: QUERY_ID }).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect(String((error as Error).message)).toMatch(/timed out/);
  });

  test("retries a timed out attempt while the retry budget lasts", async () => {
    const mock = serve([
      { kind: "hang", ms: 1_500 },
      { kind: "json", body: { QueryId: QUERY_ID, WorkUnitRanges: [] } },
    ]);
    const client = clientFor(mock, { timeoutMs: 50, maxRetries: 1 });

    const res = await client.getWorkUnits({ QueryId: QUERY_ID });

    expect(res.QueryId).toBe(QUERY_ID);
    expect(mock.requests).toHaveLength(2);
  });

  test("an external abort cancels the call instead of retrying", async () => {
    const mock = serve([], { kind: "hang", ms: 1_500 });
    const controller = new AbortController();
    const client = clientFor(mock, { timeoutMs: 1_000, maxRetries: 3 });
    setTimeout(() => controller.abort(), 25);

    await expect(
      client.getDataLakeSettings({}, { signal: controller.signal })
    ).rejects.toThrow();
    expect(mock.requests).toHaveLength(1);
  });

  test("an already aborted signal never reaches the network", async () => {
    const mock = serve();
    const controller = new AbortController();
    controller.abort();

    await expect(
      clientFor(mock).getLFTag({ TagKey: "dept" }, { signal: controller.signal })
    ).rejects.toThrow();
    expect(mock.requests).toHaveLength(0);
  });
});

describe("chaos: malformed payloads", () => {
  test("rejects a truncated JSON success body", async () => {
    const mock = serve([{ kind: "text", body: '{"LFTags":[', status: 200 }]);

    await expect(clientFor(mock).listLFTags({})).rejects.toThrow(/Malformed JSON/);
  });

  test("resolves an empty 204 response to an empty object", async () => {
    const mock = serve([{ kind: "empty", status: 204 }]);

    const res = await clientFor(mock).deleteLFTag({ TagKey: "dept" });

    expect(res).toEqual({});
  });

  test("treats a 200 with an empty body as an empty object", async () => {
    const mock = serve([{ kind: "empty", status: 200 }]);

    expect(await clientFor(mock).cancelTransaction({ TransactionId: TRANSACTION })).toEqual({});
  });

  test("keeps the raw text of an error body that is not JSON", async () => {
    const mock = serve([], { kind: "text", body: "<Error>denied</Error>", status: 403 });

    const error = await clientFor(mock)
      .getDataLakeSettings({})
      .catch((err: unknown) => err);

    expect(error).toBeInstanceOf(LakeFormationApiError);
    expect((error as LakeFormationApiError).status).toBe(403);
    expect((error as LakeFormationApiError).body).toBe("<Error>denied</Error>");
  });

  test("propagates a connection reset as a network error after the retries", async () => {
    const mock = serve();
    mock.stop();
    server = null;
    const client = new LakeFormationClient({
      baseUrl: mock.baseUrl,
      maxRetries: 1,
      timeoutMs: 500,
    });

    await expect(client.listResources({})).rejects.toThrow();
  });
});
