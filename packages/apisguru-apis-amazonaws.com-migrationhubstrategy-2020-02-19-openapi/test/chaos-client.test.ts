import { describe, expect, test } from "bun:test";
import { MigrationHubStrategyApiError, MigrationHubStrategyClient } from "../src/client";
import {
  BASE,
  chaosClient,
  mockTransport,
  type RecordedCall,
  type Reply,
} from "./helpers/mock-http";

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const JSON_HEADERS = { "Content-Type": "application/json" };

describe("chaos: rate limits and transient outages", () => {
  test("429 with Retry-After backs off and then succeeds", async () => {
    const transport = mockTransport((_call, index): Reply =>
      index === 0
        ? { status: 429, body: "slow down", headers: { "Retry-After": "0.05" } }
        : { body: JSON.stringify({ id: "latest-1" }), headers: JSON_HEADERS }
    );
    const client = chaosClient(transport, { maxRetries: 2 });

    const res = await client.getLatestAssessmentId();

    expect(res.id).toBe("latest-1");
    expect(transport.calls).toHaveLength(2);
    expect(callAt(transport.calls, 0).url).toBe(`${BASE}/get-latest-assessment-id`);
    expect(callAt(transport.calls, 1).url).toBe(callAt(transport.calls, 0).url);
  });

  test("429 is retried at most maxRetries times and then throws with status 429", async () => {
    const transport = mockTransport((): Reply => ({ status: 429, headers: { "Retry-After": "0" } }));
    const client = chaosClient(transport, { maxRetries: 1 });

    let caught: unknown;
    try {
      await client.getPortfolioSummary();
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(MigrationHubStrategyApiError);
    expect((caught as MigrationHubStrategyApiError).status).toBe(429);
    expect(transport.calls).toHaveLength(2);
  });

  test("502 gateway error is retried and then succeeds", async () => {
    const transport = mockTransport((_call, index): Reply =>
      index < 2
        ? { status: 502 }
        : { body: JSON.stringify({ nextToken: "n2" }), headers: JSON_HEADERS }
    );
    const client = chaosClient(transport, { maxRetries: 2 });

    const res = await client.listServers({ maxResults: 1 });

    expect(res.nextToken).toBe("n2");
    expect(transport.calls).toHaveLength(3);
    expect(callAt(transport.calls, 2).method).toBe("POST");
  });

  test("503 service unavailable is retried and then succeeds", async () => {
    const transport = mockTransport((_call, index): Reply =>
      index === 0
        ? { status: 503 }
        : { body: JSON.stringify({ Collectors: [] }), headers: JSON_HEADERS }
    );
    const client = chaosClient(transport, { maxRetries: 2 });

    const res = await client.listCollectors();

    expect(res.Collectors).toEqual([]);
    expect(transport.calls).toHaveLength(2);
  });

  test("504 gateway timeout is retried and then succeeds", async () => {
    const transport = mockTransport((_call, index): Reply =>
      index === 0
        ? { status: 504 }
        : { body: JSON.stringify({ id: "asm-9" }), headers: JSON_HEADERS }
    );
    const client = chaosClient(transport, { maxRetries: 2 });

    const res = await client.getAssessment({ id: "asm-9" });

    expect(res.id).toBe("asm-9");
    expect(transport.calls).toHaveLength(2);
  });

  test("a persistent 502 outage throws after exhausting retries", async () => {
    const transport = mockTransport((): Reply => ({ status: 502, body: "bad gateway" }));
    const client = chaosClient(transport, { maxRetries: 2 });

    await expect(client.getServerStrategies({ serverId: "srv-1" })).rejects.toBeInstanceOf(
      MigrationHubStrategyApiError
    );
    expect(transport.calls).toHaveLength(3);
  });

  test("a stateful 429 -> 503 -> 504 -> 200 sequence needs three retries", async () => {
    const statuses = [429, 503, 504];
    const transport = mockTransport((_call, index): Reply => {
      const status = statuses[index];
      if (status !== undefined) {
        return { status, headers: status === 429 ? { "Retry-After": "0" } : {} };
      }
      return {
        body: JSON.stringify({ applicationComponentStrategies: [] }),
        headers: JSON_HEADERS,
      };
    });
    const client = chaosClient(transport, { maxRetries: 3 });

    const res = await client.getApplicationComponentStrategies({ applicationComponentId: "c-1" });

    expect(res.applicationComponentStrategies).toEqual([]);
    expect(transport.calls).toHaveLength(4);
  });

  test("non-retryable 404 fails on the first attempt and keeps the parsed body", async () => {
    const transport = mockTransport((): Reply => ({
      status: 404,
      body: JSON.stringify({ __type: "ResourceNotFoundException", message: "missing" }),
      headers: JSON_HEADERS,
    }));
    const client = chaosClient(transport, { maxRetries: 3 });

    let caught: unknown;
    try {
      await client.getImportFileTask({ id: "task-1" });
    } catch (err) {
      caught = err;
    }

    expect(transport.calls).toHaveLength(1);
    const apiError = caught as MigrationHubStrategyApiError;
    expect(apiError.status).toBe(404);
    expect(apiError.code).toBe("ResourceNotFoundException");
  });

  test("error codes are stripped of the protocol prefix", async () => {
    const transport = mockTransport((): Reply => ({
      status: 400,
      body: JSON.stringify({ __type: "aws.protocols#ValidationException", message: "bad" }),
      headers: JSON_HEADERS,
    }));
    const client = chaosClient(transport, { maxRetries: 0 });

    let caught: unknown;
    try {
      await client.stopAssessment({ assessmentId: "asm-1" });
    } catch (err) {
      caught = err;
    }

    expect((caught as MigrationHubStrategyApiError).code).toBe("ValidationException");
  });

  test("a malformed JSON error body still produces an API error", async () => {
    const transport = mockTransport((): Reply => ({ status: 500, body: "{ this is not json" }));
    const client = chaosClient(transport, { maxRetries: 1 });

    let caught: unknown;
    try {
      await client.getPortfolioPreferences();
    } catch (err) {
      caught = err;
    }

    expect(transport.calls).toHaveLength(2);
    const apiError = caught as MigrationHubStrategyApiError;
    expect(apiError.status).toBe(500);
    expect(apiError.code).toBeUndefined();
    expect(apiError.body).toBe("{ this is not json");
  });

  test("a per-request signal aborted mid-flight rejects without retrying", async () => {
    const transport = mockTransport((): Reply => ({ delayMs: 5_000, body: "{}" }));
    const client = chaosClient(transport, { timeoutMs: 5_000, maxRetries: 0 });
    const controller = new AbortController();

    const pending = client.getServerStrategies({ serverId: "srv-2" }, { signal: controller.signal });
    setTimeout(() => controller.abort(), 10);

    await expect(pending).rejects.toThrow();
    expect(transport.calls).toHaveLength(1);
  });

  test("a constructor-level signal cancels a hanging request", async () => {
    const transport = mockTransport((): Reply => ({ delayMs: 5_000, body: "{}" }));
    const controller = new AbortController();
    const client = new MigrationHubStrategyClient({
      fetch: transport.fetch,
      timeoutMs: 5_000,
      maxRetries: 0,
      signal: controller.signal,
    });

    const pending = client.getPortfolioSummary();
    setTimeout(() => controller.abort(), 10);

    await expect(pending).rejects.toThrow();
    expect(transport.calls).toHaveLength(1);
  });
});

describe("chaos: timeouts and empty responses", () => {
  test("a hanging response is aborted by the request timeout", async () => {
    const transport = mockTransport((): Reply => ({ delayMs: 5_000, body: "{}" }));
    const client = chaosClient(transport, { timeoutMs: 20, maxRetries: 0 });

    await expect(client.getLatestAssessmentId()).rejects.toThrow();
    expect(transport.calls).toHaveLength(1);
  });

  test("a timed-out attempt is retried and can then succeed", async () => {
    const transport = mockTransport((_call, index): Reply =>
      index === 0
        ? { delayMs: 5_000, body: "{}" }
        : { body: JSON.stringify({ id: "after-timeout" }), headers: JSON_HEADERS }
    );
    const client = chaosClient(transport, { timeoutMs: 20, maxRetries: 1 });

    const res = await client.getLatestAssessmentId();

    expect(res.id).toBe("after-timeout");
    expect(transport.calls).toHaveLength(2);
  });

  test("an empty 204 response resolves to an empty object", async () => {
    const transport = mockTransport((): Reply => ({ status: 204 }));
    const client = chaosClient(transport);

    const res = await client.putPortfolioPreferences({ applicationMode: "ALL" });

    expect(res).toEqual({});
    expect(callAt(transport.calls, 0).method).toBe("POST");
  });

  test("an empty 200 body resolves to an empty object", async () => {
    const transport = mockTransport((): Reply => ({ status: 200, body: "" }));
    const client = chaosClient(transport);

    const res = await client.updateServerConfig({ serverId: "srv-3" });

    expect(res).toEqual({});
    expect(callAt(transport.calls, 0).url).toBe(`${BASE}/update-server-config/`);
  });

  test("concurrent requests keep independent stateful responses", async () => {
    const transport = mockTransport((call): Reply => ({
      body: JSON.stringify({ echo: call.url }),
      headers: JSON_HEADERS,
    }));
    const client = chaosClient(transport);

    const results = await Promise.all([
      client.getAssessment({ id: "a-1" }),
      client.getAssessment({ id: "a-2" }),
      client.getAssessment({ id: "a-3" }),
    ]);

    expect(transport.calls).toHaveLength(3);
    const echoes = results.map((r) => String((r as Record<string, unknown>).echo));
    expect(echoes).toEqual([
      `${BASE}/get-assessment/a-1`,
      `${BASE}/get-assessment/a-2`,
      `${BASE}/get-assessment/a-3`,
    ]);
  });

  test("retries rebuild the same method, path, headers and JSON body", async () => {
    const transport = mockTransport((_call, index): Reply =>
      index === 0
        ? { status: 503 }
        : { body: JSON.stringify({ id: "import-7" }), headers: JSON_HEADERS }
    );
    const client = chaosClient(transport, { maxRetries: 1 });

    await client.startImportFileTask(
      { S3Bucket: "migrationhub-strategy-bucket", name: "import-1", s3key: "in/servers.csv" },
      { headers: { "X-Attempt": "1" } }
    );

    const first = callAt(transport.calls, 0);
    const second = callAt(transport.calls, 1);
    expect(second.url).toBe(first.url);
    expect(second.method).toBe(first.method);
    expect(second.body).toBe(first.body);
    expect(second.headers.get("X-Attempt")).toBe("1");
    expect(second.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(second.body ?? "{}") as Record<string, unknown>;
    expect(sent.name).toBe("import-1");
  });
});
