import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { FinSpaceDataApiError, FinSpaceDataClient } from "../src/client";
import {
  emptyStep,
  hangStep,
  rawStep,
  retryAfterStep,
  startMock,
  statusStep,
  type MockServer,
} from "./mock";

let server: MockServer;

beforeEach(() => {
  server = startMock();
});

afterEach(() => {
  server.stop();
});

interface ClientTuning {
  maxRetries?: number;
  timeoutMs?: number;
}

function client(tuning: ClientTuning = {}): FinSpaceDataClient {
  return new FinSpaceDataClient({
    baseUrl: server.baseUrl,
    maxRetries: tuning.maxRetries ?? 2,
    timeoutMs: tuning.timeoutMs ?? 1000,
  });
}

async function captured(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error("expected the call to reject");
}

describe("chaos: 429 rate limiting", () => {
  test("429 with Retry-After backs off and then succeeds", async () => {
    server.state.script = [retryAfterStep(429, "0.05"), retryAfterStep(429, "0")];

    const res = (await client().listDatasets()) as { ok?: boolean };

    expect(res.ok).toBe(true);
    expect(server.state.requests).toHaveLength(3);
  });

  test("429 honours Retry-After instead of the default backoff", async () => {
    server.state.script = [retryAfterStep(429, "0.12")];
    const started = Date.now();

    await client().listDatasets();

    expect(Date.now() - started).toBeGreaterThanOrEqual(100);
    expect(server.state.requests).toHaveLength(2);
  });

  test("a garbage Retry-After falls back to exponential backoff", async () => {
    server.state.script = [retryAfterStep(429, "soon")];
    const started = Date.now();

    await client().listDatasets();

    expect(Date.now() - started).toBeLessThan(500);
    expect(server.state.requests).toHaveLength(2);
  });

  test("429 exhausts maxRetries and throws an API error with status 429", async () => {
    server.state.script = [retryAfterStep(429, "0"), retryAfterStep(429, "0")];

    const error = await captured(client({ maxRetries: 1 }).listDatasets());

    expect(error).toBeInstanceOf(FinSpaceDataApiError);
    expect((error as FinSpaceDataApiError).status).toBe(429);
    expect(server.state.requests).toHaveLength(2);
  });

  test("a 429 storm then success keeps the request count exact", async () => {
    server.state.script = [
      retryAfterStep(429, "0"),
      retryAfterStep(429, "0"),
      retryAfterStep(429, "0"),
    ];

    await client({ maxRetries: 3 }).listUsers({ maxResults: 5 });

    expect(server.state.requests).toHaveLength(4);
    for (const request of server.state.requests) {
      expect(request.search).toBe("?maxResults=5");
    }
  });
});

describe("chaos: transient outages", () => {
  test("502 is retried and then succeeds", async () => {
    server.state.script = [statusStep(502)];

    const res = (await client().getUser({ userId: "u1" })) as { ok?: boolean };

    expect(res.ok).toBe(true);
    expect(server.state.requests).toHaveLength(2);
  });

  test("503 then 504 then success takes three attempts", async () => {
    server.state.script = [statusStep(503), statusStep(504)];

    await client({ maxRetries: 2 }).listDatasets();

    expect(server.state.requests).toHaveLength(3);
  });

  test("504 exhausts retries and throws with status 504", async () => {
    server.state.script = [statusStep(504), statusStep(504)];

    const error = await captured(client({ maxRetries: 1 }).listDatasets());

    expect((error as FinSpaceDataApiError).status).toBe(504);
    expect(server.state.requests).toHaveLength(2);
  });

  test("500 is treated as transient", async () => {
    server.state.script = [statusStep(500)];

    await client().listDatasets();

    expect(server.state.requests).toHaveLength(2);
  });

  test("400 is not retried", async () => {
    server.state.script = [statusStep(400, { message: "bad request" })];

    const error = await captured(client().listDatasets());

    expect((error as FinSpaceDataApiError).status).toBe(400);
    expect(server.state.requests).toHaveLength(1);
  });

  test("retries reuse the same URL, method and body", async () => {
    server.state.script = [statusStep(503)];

    await client().createDataset({
      datasetTitle: "title",
      kind: "TABULAR",
      permissionGroupParams: {},
    });

    expect(server.state.requests).toHaveLength(2);
    const [first, second] = server.state.requests;
    expect(first?.path).toBe(second?.path);
    expect(first?.method).toBe("POST");
    expect(second?.method).toBe("POST");
    expect(first?.body).toBe(second?.body);
    expect(JSON.parse(second?.body ?? "{}")).toMatchObject({ datasetTitle: "title" });
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging response is aborted by the timeout", async () => {
    server.state.script = [hangStep(250)];

    const error = await captured(client({ timeoutMs: 10, maxRetries: 0 }).listDatasets());

    expect(error).toBeInstanceOf(Error);
    expect(server.state.requests).toHaveLength(1);
  });

  test("a timeout is retried up to maxRetries", async () => {
    server.state.script = [hangStep(250), hangStep(250), hangStep(250)];

    await captured(client({ timeoutMs: 5, maxRetries: 2 }).listDatasets());

    expect(server.state.requests).toHaveLength(3);
  });

  test("a caller abort stops retries immediately", async () => {
    server.state.script = [hangStep(250), hangStep(250), hangStep(250)];
    const controller = new AbortController();
    const pending = client({ timeoutMs: 5000, maxRetries: 2 }).listDatasets(undefined, {
      signal: controller.signal,
    });
    setTimeout(() => controller.abort(), 20);

    const error = await captured(pending);

    expect(error).toBeInstanceOf(Error);
    expect(server.state.requests).toHaveLength(1);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a success response is returned as text", async () => {
    server.state.script = [rawStep("{not-json", { status: 200 })];

    const res = await client().listDatasets();

    expect(res).toBe("{not-json");
  });

  test("malformed JSON on an error response is preserved on the error", async () => {
    server.state.script = [rawStep("<html>boom</html>", { status: 400 })];

    const error = await captured(client().listDatasets());

    expect(error).toBeInstanceOf(FinSpaceDataApiError);
    expect((error as FinSpaceDataApiError).status).toBe(400);
    expect((error as FinSpaceDataApiError).body).toBe("<html>boom</html>");
  });

  test("an empty 204 resolves to undefined", async () => {
    server.state.script = [emptyStep()];

    const res = await client().deleteDataset({ datasetId: "ds1", clientToken: "t" });

    expect(res).toBeUndefined();
  });

  test("an empty 200 body resolves to undefined", async () => {
    server.state.script = [rawStep("", { status: 200 })];

    const res = await client().getUser({ userId: "u1" });

    expect(res).toBeUndefined();
  });

  test("a truncated JSON body is not silently parsed", async () => {
    server.state.script = [rawStep('{"datasets":[', { status: 200 })];

    const res = await client().listDatasets();

    expect(res).toBe('{"datasets":[');
  });
});
