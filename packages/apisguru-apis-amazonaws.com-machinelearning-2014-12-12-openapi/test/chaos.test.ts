import { afterEach, describe, expect, test } from "bun:test";
import { MachineLearningApiError, MachineLearningClient } from "../src/client";
import type { JsonObject } from "../src/client";
import {
  chaosClient,
  empty,
  flakyFetch,
  hang,
  malformed,
  ok,
  outage,
  startChaosServer,
  throttle,
  type ChaosServer,
  type Step,
} from "./chaos";

const MODEL_ID = "exampleModelId";
let running: ChaosServer | null = null;

function server(...plan: Step[]): ChaosServer {
  running = startChaosServer(...plan);
  return running;
}

afterEach(async () => {
  if (running !== null) {
    await running.close();
    running = null;
  }
});

describe("chaos: 429 throttling with Retry-After", () => {
  test("backs off for Retry-After seconds and then succeeds", async () => {
    const chaos = server(throttle(1), ok({ MLModelId: MODEL_ID }));
    const client = chaosClient(chaos, { maxRetries: 3 });

    const res = await client.getMLModel({ MLModelId: MODEL_ID });

    expect(res.MLModelId).toBe(MODEL_ID);
    expect(chaos.calls).toHaveLength(2);
    const gap = (chaos.calls[1]?.at ?? 0) - (chaos.calls[0]?.at ?? 0);
    expect(gap).toBeGreaterThanOrEqual(900);
  });

  test("clamps a hostile Retry-After to the 2s ceiling", async () => {
    const chaos = server(throttle(120), ok({ MLModelId: MODEL_ID }));
    const client = chaosClient(chaos, { maxRetries: 1 });

    const started = Date.now();
    const res = await client.getMLModel({ MLModelId: MODEL_ID });
    const elapsed = Date.now() - started;

    expect(res.MLModelId).toBe(MODEL_ID);
    expect(elapsed).toBeGreaterThanOrEqual(1900);
    expect(elapsed).toBeLessThan(4000);
  });

  test("surfaces the 429 as MachineLearningApiError once retries are exhausted", async () => {
    const chaos = server(throttle(0));
    const client = chaosClient(chaos, { maxRetries: 2 });

    let caught: unknown;
    try {
      await client.describeMLModels({ Limit: 1 });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(MachineLearningApiError);
    expect((caught as MachineLearningApiError).status).toBe(429);
    expect(chaos.calls).toHaveLength(3);
  });

  test("does not retry a 429 when maxRetries is zero", async () => {
    const chaos = server(throttle(0));
    const client = chaosClient(chaos, { maxRetries: 0 });

    await expect(client.getDataSource({ DataSourceId: "ds-1" })).rejects.toBeInstanceOf(
      MachineLearningApiError
    );
    expect(chaos.calls).toHaveLength(1);
  });
});

describe("chaos: 502/503/504 transient outages", () => {
  test("retries a 502 then a 503 then succeeds", async () => {
    const chaos = server(outage(502), outage(503), ok({ EvaluationId: "ev-1" }));
    const client = chaosClient(chaos, { maxRetries: 3 });

    const res = await client.getEvaluation({ EvaluationId: "ev-1" });

    expect(res.EvaluationId).toBe("ev-1");
    expect(chaos.calls).toHaveLength(3);
  });

  test("retries a 504 gateway timeout", async () => {
    const chaos = server(outage(504), ok({ DataSourceId: "ds-1" }));
    const client = chaosClient(chaos, { maxRetries: 2 });

    const res = await client.getDataSource({ DataSourceId: "ds-1" });

    expect(res.DataSourceId).toBe("ds-1");
    expect(chaos.calls).toHaveLength(2);
  });

  test("gives up after maxRetries on a persistent 503 and reports the status", async () => {
    const chaos = server(outage(503));
    const client = chaosClient(chaos, { maxRetries: 2 });

    let caught: unknown;
    try {
      await client.deleteMLModel({ MLModelId: MODEL_ID });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(MachineLearningApiError);
    expect((caught as MachineLearningApiError).status).toBe(503);
    expect(chaos.calls).toHaveLength(3);
  });

  test("a 500 is retried like the other transient statuses", async () => {
    const chaos = server({ kind: "status", status: 500, body: "boom" }, ok({ MLModelId: MODEL_ID }));
    const client = chaosClient(chaos, { maxRetries: 2 });

    const res = await client.getMLModel({ MLModelId: MODEL_ID });

    expect(res.MLModelId).toBe(MODEL_ID);
    expect(chaos.calls).toHaveLength(2);
  });
});

describe("chaos: transport failures", () => {
  test("retries a rejecting fetch and then succeeds", async () => {
    const chaos = server(ok({ BatchPredictionId: "bp-1" }));
    const flaky = flakyFetch(2, chaos.fetch);
    const client = new MachineLearningClient({
      baseUrl: chaos.origin,
      fetch: flaky.fetch,
      maxRetries: 3,
    });

    const res = await client.getBatchPrediction({ BatchPredictionId: "bp-1" });

    expect(res.BatchPredictionId).toBe("bp-1");
    expect(flaky.attempts()).toBe(3);
    expect(chaos.calls).toHaveLength(1);
  });

  test("a permanently rejecting fetch surfaces the transport error", async () => {
    const chaos = server(ok({}));
    const flaky = flakyFetch(10, chaos.fetch);
    const client = new MachineLearningClient({
      baseUrl: chaos.origin,
      fetch: flaky.fetch,
      maxRetries: 1,
    });

    await expect(client.getMLModel({ MLModelId: MODEL_ID })).rejects.toThrow(/socket hang up/);
    expect(flaky.attempts()).toBe(2);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging response via the client timeout", async () => {
    const chaos = server(hang(1500));
    const client = chaosClient(chaos, { maxRetries: 0, timeoutMs: 40 });

    const started = Date.now();
    await expect(client.getMLModel({ MLModelId: MODEL_ID })).rejects.toThrow();
    expect(Date.now() - started).toBeLessThan(1200);
  });

  test("retries a timed-out request when retries are allowed", async () => {
    const chaos = server(hang(300), ok({ MLModelId: MODEL_ID }));
    const client = chaosClient(chaos, { maxRetries: 2, timeoutMs: 30 });

    const res = await client.getMLModel({ MLModelId: MODEL_ID });

    expect(res.MLModelId).toBe(MODEL_ID);
    expect(chaos.calls.length).toBeGreaterThanOrEqual(2);
  });

  test("an external abort during a hang stops immediately without retrying", async () => {
    const chaos = server(hang(1500));
    const controller = new AbortController();
    const client = chaosClient(chaos, { maxRetries: 3, timeoutMs: 5000 });
    setTimeout(() => controller.abort(), 20);

    await expect(
      client.getMLModel({ MLModelId: MODEL_ID }, { signal: controller.signal })
    ).rejects.toThrow();
    expect(chaos.calls).toHaveLength(1);
  });

  test("an already-aborted signal never reaches the network", async () => {
    const chaos = server(ok({}));
    const controller = new AbortController();
    controller.abort();
    const client = chaosClient(chaos, { maxRetries: 2, timeoutMs: 1000 });

    await expect(
      client.getMLModel({ MLModelId: MODEL_ID }, { signal: controller.signal })
    ).rejects.toThrow();
  });
});

describe("chaos: malformed and empty bodies", () => {
  test("returns the raw text when a 200 body is not JSON", async () => {
    const chaos = server(malformed('{"Results": ['));
    const client = chaosClient(chaos, { maxRetries: 0 });

    const res = await client.describeMLModels({ Limit: 1 });

    expect(res as unknown as string).toBe('{"Results": [');
    expect(chaos.calls).toHaveLength(1);
  });

  test("treats an empty 204 as an empty object", async () => {
    const chaos = server(empty(204));
    const client = chaosClient(chaos, { maxRetries: 0 });

    const res = await client.deleteDataSource({ DataSourceId: "ds-1" });

    expect(res).toEqual({} as JsonObject);
    expect(chaos.calls).toHaveLength(1);
  });

  test("keeps the malformed body on a 400 error for inspection", async () => {
    const chaos = server(malformed("<html>bad request</html>", 400));
    const client = chaosClient(chaos, { maxRetries: 0 });

    let caught: unknown;
    try {
      await client.getMLModel({ MLModelId: MODEL_ID });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(MachineLearningApiError);
    expect((caught as MachineLearningApiError).body).toBe("<html>bad request</html>");
    expect((caught as MachineLearningApiError).code).toBeUndefined();
  });

  test("an empty 200 body parses to an empty object", async () => {
    const chaos = server(malformed("", 200));
    const client = chaosClient(chaos, { maxRetries: 0 });

    const res = await client.getMLModel({ MLModelId: MODEL_ID });

    expect(res).toEqual({} as JsonObject);
  });

  test("a 503 with an HTML body is still retried and then fails cleanly", async () => {
    const chaos = server(malformed("<html>overloaded</html>", 503));
    const client = chaosClient(chaos, { maxRetries: 1 });

    await expect(client.getMLModel({ MLModelId: MODEL_ID })).rejects.toBeInstanceOf(
      MachineLearningApiError
    );
    expect(chaos.calls).toHaveLength(2);
  });
});

describe("chaos: stateful request accounting", () => {
  test("every retry re-sends the identical target and payload", async () => {
    const chaos = server(throttle(0), outage(503), ok({ MLModelId: MODEL_ID }));
    const client = chaosClient(chaos, { maxRetries: 3 });
    const body = { MLModelId: MODEL_ID, Verbose: true };

    await client.getMLModel(body);

    expect(chaos.calls).toHaveLength(3);
    const targets = new Set(chaos.calls.map((call) => call.target));
    expect(targets.size).toBe(1);
    expect([...targets][0]).toBe("AmazonML_20141212.GetMLModel");
    const bodies = new Set(chaos.calls.map((call) => call.body));
    expect(bodies.size).toBe(1);
    expect(JSON.parse([...bodies][0] ?? "{}") as JsonObject).toEqual(body);
  });

  test("concurrent requests each get their own plan step", async () => {
    const chaos = server(ok({ MLModelId: "a" }), ok({ MLModelId: "b" }), ok({ MLModelId: "c" }));
    const client = chaosClient(chaos, { maxRetries: 0 });

    const results = await Promise.all([
      client.getMLModel({ MLModelId: "a" }),
      client.getMLModel({ MLModelId: "b" }),
      client.getMLModel({ MLModelId: "c" }),
    ]);

    expect(results.map((r) => r.MLModelId)).toEqual(["a", "b", "c"]);
    expect(chaos.calls).toHaveLength(3);
  });

  test("a retried request keeps its pagination query string", async () => {
    const chaos = server(outage(502), ok({ Results: [] }));
    const client = chaosClient(chaos, { maxRetries: 1 });

    await client.describeMLModels({ Limit: 7, NextToken: "tok-9" });

    expect(chaos.calls).toHaveLength(2);
    for (const call of chaos.calls) {
      expect(call.url).toContain("Limit=7");
      expect(call.url).toContain("NextToken=tok-9");
    }
  });

  test("a 403 is never retried and keeps its error code", async () => {
    const chaos = server(malformed('{"__type":"AuthException#Denied"}', 403));
    const client = chaosClient(chaos, { maxRetries: 3 });

    let caught: unknown;
    try {
      await client.getMLModel({ MLModelId: MODEL_ID });
    } catch (error) {
      caught = error;
    }

    expect((caught as MachineLearningApiError).code).toBe("Denied");
    expect(chaos.calls).toHaveLength(1);
  });

  test("a scripted plan can be extended while the server is live", async () => {
    const chaos = server(ok({ MLModelId: "first" }));
    const client = chaosClient(chaos, { maxRetries: 0 });

    await client.getMLModel({ MLModelId: "first" });
    chaos.push(ok({ MLModelId: "second" }), ok({ MLModelId: "third" }));
    const second = await client.getMLModel({ MLModelId: "second" });
    const third = await client.getMLModel({ MLModelId: "third" });

    expect(second.MLModelId).toBe("second");
    expect(third.MLModelId).toBe("third");
    expect(chaos.calls).toHaveLength(3);
  });
});
