/**
 * Stateful chaos mock HTTP suite.
 *
 * A local `Bun.serve` mock answers each request from a scripted per-request
 * step, so the client sees genuinely changing behaviour: 429 throttling with
 * `Retry-After`, 502/503/504 transient outages, hangs that must be cut by the
 * AbortController timeout, malformed JSON, and empty 204 responses.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { DsApiError, DsClient, type JsonObject } from "../src/client";

type Step = (request: Request, index: number) => Response | Promise<Response>;

interface Harness {
  readonly url: string;
  readonly hits: () => number;
  readonly bodies: string[];
  readonly targets: string[];
  readonly stop: () => void;
}

const running: Array<() => void> = [];

afterEach(() => {
  while (running.length > 0) {
    running.pop()?.();
  }
});

function serve(steps: Step[]): Harness {
  let count = 0;
  const bodies: string[] = [];
  const targets: string[] = [];
  const server = Bun.serve({
    port: 0,
    fetch: async (request: Request): Promise<Response> => {
      const index = count;
      count += 1;
      bodies.push(await request.text());
      targets.push(request.headers.get("X-Amz-Target") ?? "");
      const step = steps[Math.min(index, steps.length - 1)];
      if (step === undefined) {
        return json({});
      }
      return step(request, index);
    },
  });
  const stop = (): void => {
    void server.stop(true);
  };
  running.push(stop);
  return {
    url: `http://localhost:${server.port}`,
    hits: () => count,
    bodies,
    targets,
    stop,
  };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/x-amz-json-1.1", ...headers },
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function clientFor(harness: Harness, config: { timeoutMs?: number; maxRetries?: number } = {}): DsClient {
  return new DsClient({
    baseUrl: harness.url,
    timeoutMs: config.timeoutMs ?? 5_000,
    maxRetries: config.maxRetries ?? 2,
  });
}

const DIRECTORY_ID = "d-9267633c56";

describe("chaos: 429 throttling with Retry-After", () => {
  test("backs off on 429 with Retry-After and then succeeds", async () => {
    const harness = serve([
      () => json({ __type: "ThrottlingException" }, 429, { "Retry-After": "0" }),
      () => json({ DirectoryId: DIRECTORY_ID }),
    ]);
    const client = clientFor(harness);

    const result = await client.deleteDirectory({ DirectoryId: DIRECTORY_ID });

    expect(result.DirectoryId).toBe(DIRECTORY_ID);
    expect(harness.hits()).toBe(2);
  });

  test("gives up after maxRetries 429s and surfaces the throttling error", async () => {
    const harness = serve([
      () => json({ __type: "ThrottlingException", message: "slow down" }, 429, { "Retry-After": "0" }),
    ]);
    const client = clientFor(harness, { maxRetries: 2 });

    let caught: unknown;
    try {
      await client.getDirectoryLimits();
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(DsApiError);
    const apiError = caught as DsApiError;
    expect(apiError.status).toBe(429);
    expect(apiError.code).toBe("ThrottlingException");
    expect(harness.hits()).toBe(3);
  });

  test("honours Retry-After instead of the default backoff", async () => {
    let attempt = 0;
    const delays: number[] = [];
    const fetchImpl = (async (): Promise<Response> => {
      attempt += 1;
      if (attempt === 1) {
        return json({}, 429, { "Retry-After": "0.15" });
      }
      return json({ ok: true });
    }) as unknown as typeof globalThis.fetch;
    const client = new DsClient({ fetch: fetchImpl, maxRetries: 1 });

    const started = performance.now();
    await client.getDirectoryLimits();
    delays.push(performance.now() - started);

    expect(delays[0]).toBeGreaterThanOrEqual(140);
    expect(attempt).toBe(2);
  });

  test("falls back to exponential backoff when Retry-After is not numeric", async () => {
    let attempt = 0;
    const fetchImpl = (async (): Promise<Response> => {
      attempt += 1;
      if (attempt === 1) {
        return json({}, 429, { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" });
      }
      return json({ ok: true });
    }) as unknown as typeof globalThis.fetch;
    const client = new DsClient({ fetch: fetchImpl, maxRetries: 1 });

    const started = performance.now();
    await client.getDirectoryLimits();
    const elapsed = performance.now() - started;

    expect(elapsed).toBeLessThan(140);
    expect(attempt).toBe(2);
  });
});

describe("chaos: 5xx transient outages", () => {
  test("retries 502, 503 and 504 in order before succeeding", async () => {
    const harness = serve([
      () => new Response("bad gateway", { status: 502 }),
      () => new Response("unavailable", { status: 503 }),
      () => new Response("gateway timeout", { status: 504 }),
      () => json({ Snapshots: [{ SnapshotId: "s-1" }] }),
    ]);
    const client = clientFor(harness, { maxRetries: 3 });

    const result = await client.describeSnapshots();

    expect(result.Snapshots?.[0]?.SnapshotId).toBe("s-1");
    expect(harness.hits()).toBe(4);
  });

  test("retries a 500 server error", async () => {
    const harness = serve([
      () => new Response("boom", { status: 500 }),
      () => json({ Tags: [] }),
    ]);
    const client = clientFor(harness, { maxRetries: 1 });

    const result = await client.listTagsForResource({ ResourceId: DIRECTORY_ID });

    expect(result.Tags).toEqual([]);
    expect(harness.hits()).toBe(2);
  });

  test("stops retrying a persistent 503 after maxRetries", async () => {
    const harness = serve([() => new Response("unavailable", { status: 503 })]);
    const client = clientFor(harness, { maxRetries: 1 });

    await expect(client.removeRegion({ DirectoryId: DIRECTORY_ID })).rejects.toBeInstanceOf(
      DsApiError
    );
    expect(harness.hits()).toBe(2);
  });

  test("does not retry a non-retryable 400", async () => {
    const harness = serve([
      () => json({ __type: "InvalidParameterException", message: "bad" }, 400),
    ]);
    const client = clientFor(harness, { maxRetries: 3 });

    await expect(client.deleteDirectory({ DirectoryId: DIRECTORY_ID })).rejects.toBeInstanceOf(
      DsApiError
    );
    expect(harness.hits()).toBe(1);
  });

  test("re-sends the same target header and body on every retry", async () => {
    const harness = serve([
      () => new Response("unavailable", { status: 503 }),
      () => json({ DirectoryId: DIRECTORY_ID }),
    ]);
    const client = clientFor(harness, { maxRetries: 1 });

    await client.deleteDirectory({ DirectoryId: DIRECTORY_ID });

    expect(harness.hits()).toBe(2);
    expect(harness.targets).toEqual([
      "DirectoryService_20150416.DeleteDirectory",
      "DirectoryService_20150416.DeleteDirectory",
    ]);
    expect(harness.bodies).toEqual([JSON.stringify({ DirectoryId: DIRECTORY_ID }), JSON.stringify({ DirectoryId: DIRECTORY_ID })]);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hung request when the timeout elapses", async () => {
    const harness = serve([
      async () => {
        await sleep(250);
        return json({});
      },
    ]);
    const client = clientFor(harness, { timeoutMs: 20, maxRetries: 0 });

    await expect(client.getDirectoryLimits()).rejects.toThrow();
  });

  test("retries a timed out request and then gives up", async () => {
    const harness = serve([
      async () => {
        await sleep(250);
        return json({});
      },
    ]);
    const client = clientFor(harness, { timeoutMs: 15, maxRetries: 1 });

    await expect(client.getDirectoryLimits()).rejects.toThrow();
    expect(harness.hits()).toBe(2);
  });

  test("propagates an external abort raised while the request is in flight", async () => {
    const harness = serve([
      async () => {
        await sleep(250);
        return json({});
      },
    ]);
    const controller = new AbortController();
    const client = new DsClient({ baseUrl: harness.url, signal: controller.signal, maxRetries: 0 });
    const pending = client.getDirectoryLimits();
    setTimeout(() => controller.abort(), 20);

    await expect(pending).rejects.toThrow();
  });

  test("never sends a request when the signal is already aborted", async () => {
    const harness = serve([() => json({})]);
    const controller = new AbortController();
    controller.abort();
    const client = new DsClient({ baseUrl: harness.url, signal: controller.signal });

    await expect(client.getDirectoryLimits()).rejects.toThrow(/abort/i);
    expect(harness.hits()).toBe(0);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("keeps the raw text of a malformed JSON error body", async () => {
    const harness = serve([
      () => new Response("<html>gateway exploded</html>", { status: 500 }),
    ]);
    const client = clientFor(harness, { maxRetries: 0 });

    let caught: unknown;
    try {
      await client.getDirectoryLimits();
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(DsApiError);
    const apiError = caught as DsApiError;
    expect(apiError.status).toBe(500);
    expect(apiError.body).toBe("<html>gateway exploded</html>");
    expect(apiError.code).toBeUndefined();
  });

  test("tolerates a malformed JSON success body by returning the raw text", async () => {
    const harness = serve([() => new Response("not-json", { status: 200 })]);
    const client = clientFor(harness);

    const result = await client.getDirectoryLimits();

    expect(result as unknown).toBe("not-json");
  });

  test("resolves an empty 204 response to an empty object", async () => {
    const harness = serve([() => new Response(null, { status: 204 })]);
    const client = clientFor(harness);

    const result = await client.deleteDirectory({ DirectoryId: DIRECTORY_ID });

    expect(result).toEqual({} as JsonObject);
  });

  test("resolves a 200 with an empty body to an empty object", async () => {
    const harness = serve([() => new Response("", { status: 200 })]);
    const client = clientFor(harness);

    expect(await client.enableSso({ DirectoryId: DIRECTORY_ID })).toEqual({} as JsonObject);
  });

  test("parses an AWS error code from __type and from a bare code field", async () => {
    const harness = serve([
      () => json({ __type: "com.amazonaws.ds#EntityDoesNotExistException" }, 400),
      () => json({ code: "ClientException", message: "nope" }, 400),
    ]);
    const client = clientFor(harness);

    const first = await client.deleteDirectory({ DirectoryId: DIRECTORY_ID }).catch((error: unknown) => error);
    expect((first as DsApiError).code).toBe("EntityDoesNotExistException");

    const second = await client.deleteDirectory({ DirectoryId: DIRECTORY_ID }).catch((error: unknown) => error);
    expect((second as DsApiError).code).toBe("ClientException");
  });
});

describe("chaos: stateful behaviour across calls", () => {
  test("each call sees the next scripted state of the mock", async () => {
    const harness = serve([
      () => new Response("unavailable", { status: 503 }),
      () => json({ NextToken: "page-2" }),
      () => json({ NextToken: "page-3" }),
    ]);
    const client = clientFor(harness, { maxRetries: 1 });

    const first = await client.describeDirectories({ Limit: 1 });
    const second = await client.describeDirectories({ Limit: 1 });

    expect(first.NextToken).toBe("page-2");
    expect(second.NextToken).toBe("page-3");
    expect(harness.hits()).toBe(3);
  });

  test("a 429 storm followed by recovery completes with one client", async () => {
    const harness = serve([
      () => json({}, 429, { "Retry-After": "0" }),
      () => json({}, 429, { "Retry-After": "0" }),
      () => json({ Trusts: [{ TrustId: "t-1" }] }),
    ]);
    const client = clientFor(harness, { maxRetries: 2 });

    const result = await client.describeTrusts();

    expect(result.Trusts?.[0]?.TrustId).toBe("t-1");
    expect(harness.hits()).toBe(3);
  });
});
