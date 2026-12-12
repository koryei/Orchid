import { afterEach, describe, expect, test } from "bun:test";
import { SmsApiError, SmsClient, TARGET_PREFIX, type SmsClientConfig } from "../src/client";

interface Hit {
  target: string | null;
  body: string | undefined;
  contentType: string | null;
  at: number;
}

interface Mock {
  baseUrl: string;
  hits: Hit[];
  stop: () => void;
}

type Step = (hit: Hit, index: number) => Response | Promise<Response>;

const running: Mock[] = [];

function startMock(step: Step): Mock {
  const hits: Hit[] = [];
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      const body = await request.text();
      const hit: Hit = {
        target: request.headers.get("x-amz-target"),
        body: body.length === 0 ? undefined : body,
        contentType: request.headers.get("content-type"),
        at: Date.now(),
      };
      hits.push(hit);
      return step(hit, hits.length - 1);
    },
  });
  const mock: Mock = {
    baseUrl: `http://127.0.0.1:${server.port}`,
    hits,
    stop: () => {
      server.stop(true);
    },
  };
  running.push(mock);
  return mock;
}

afterEach(() => {
  while (running.length > 0) {
    running.pop()?.stop();
  }
});

const JSON_HEADERS = { "Content-Type": "application/json" };

const json = (body: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), { status, headers: { ...JSON_HEADERS, ...headers } });

const clientFor = (mock: Mock, extra: SmsClientConfig = {}): SmsClient =>
  new SmsClient({ baseUrl: mock.baseUrl, maxRetries: 0, timeoutMs: 2_000, ...extra });

interface Echo {
  echo?: string;
}

const echoOf = (value: unknown): string | undefined => (value as Echo).echo;

describe("chaos: rate limits and transient outages", () => {
  test("retries a 429 honouring a fractional Retry-After delay", async () => {
    const mock = startMock((_hit, index) =>
      index === 0
        ? new Response("slow down", { status: 429, headers: { "Retry-After": "0.05" } })
        : json({ apps: [{ appId: "app-1" }] })
    );
    const client = clientFor(mock, { maxRetries: 2 });

    const started = Date.now();
    const res = await client.listApps();

    expect(res.apps?.[0]?.appId).toBe("app-1");
    expect(mock.hits).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(40);
  });

  test("surfaces a 429 as SmsApiError once retries are exhausted", async () => {
    const mock = startMock(() =>
      new Response("throttled", { status: 429, headers: { "Retry-After": "0" } })
    );
    const client = clientFor(mock, { maxRetries: 1 });

    await expect(client.getConnectors()).rejects.toBeInstanceOf(SmsApiError);
    expect(mock.hits).toHaveLength(2);
  });

  test("retries a 502 gateway error and then succeeds", async () => {
    const mock = startMock((_hit, index) =>
      index === 0 ? new Response("bad gateway", { status: 502 }) : json({ serverList: [] })
    );
    const client = clientFor(mock, { maxRetries: 1 });

    const res = await client.getServers();

    expect(res.serverList).toEqual([]);
    expect(mock.hits).toHaveLength(2);
  });

  test("retries consecutive 503 responses up to maxRetries", async () => {
    const mock = startMock((_hit, index) =>
      index < 2 ? new Response("unavailable", { status: 503 }) : json({ replicationJobId: "job-1" })
    );
    const client = clientFor(mock, { maxRetries: 2 });

    const res = await client.createReplicationJob({
      serverId: "s-1",
      seedReplicationTime: "2024-05-01T12:00:00Z",
    });

    expect(res.replicationJobId).toBe("job-1");
    expect(mock.hits).toHaveLength(3);
  });

  test("gives up on a persistent 504 and reports the status", async () => {
    const mock = startMock(() => new Response("timeout", { status: 504 }));
    const client = clientFor(mock, { maxRetries: 2 });

    let caught: unknown;
    try {
      await client.getApp({ appId: "app-1" });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(SmsApiError);
    expect((caught as SmsApiError).status).toBe(504);
    expect(mock.hits).toHaveLength(3);
  });

  test("retries a 500 once and then succeeds", async () => {
    const mock = startMock((_hit, index) =>
      index === 0 ? new Response("boom", { status: 500 }) : json({ apps: [] })
    );
    const client = clientFor(mock, { maxRetries: 2 });

    const res = await client.listApps();

    expect(res.apps).toEqual([]);
    expect(mock.hits).toHaveLength(2);
  });

  test("does not retry a 400 client error", async () => {
    const mock = startMock(() => json({ __type: "InvalidParameterException" }, 400));
    const client = clientFor(mock, { maxRetries: 2 });

    await expect(client.listApps()).rejects.toBeInstanceOf(SmsApiError);
    expect(mock.hits).toHaveLength(1);
  });

  test("replays the same target header and body on every retry", async () => {
    const mock = startMock((_hit, index) =>
      index < 2 ? new Response("busy", { status: 503 }) : json({})
    );
    const client = clientFor(mock, { maxRetries: 2 });

    await client.deleteApp({ appId: "app-9", forceTerminateApp: true });

    expect(mock.hits).toHaveLength(3);
    for (const hit of mock.hits) {
      expect(hit.target).toBe(`${TARGET_PREFIX}.DeleteApp`);
      expect(hit.body).toBe(JSON.stringify({ appId: "app-9", forceTerminateApp: true }));
      expect(hit.contentType).toBe("application/json");
    }
  });

  test("walks a stateful 429 -> 503 -> 200 sequence in one call", async () => {
    const mock = startMock((_hit, index) => {
      if (index === 0) return new Response("", { status: 429, headers: { "Retry-After": "0" } });
      if (index === 1) return new Response("", { status: 503 });
      return json({ nextToken: "page-2", connectorList: [{ connectorId: "c-1" }] });
    });
    const client = clientFor(mock, { maxRetries: 3 });

    const res = await client.getConnectors({ maxResults: 2 });

    expect(res.nextToken).toBe("page-2");
    expect(mock.hits).toHaveLength(3);
    expect(mock.hits[0]?.at).toBeLessThanOrEqual(mock.hits[2]?.at ?? 0);
  });
});

describe("chaos: malformed payloads", () => {
  test("returns raw text when a 200 body is not valid JSON", async () => {
    const mock = startMock(() => new Response("{not json", { status: 200 }));
    const client = clientFor(mock);

    const res = await client.listApps();

    expect(res as unknown).toBe("{not json");
  });

  test("resolves undefined for an empty 204 response", async () => {
    const mock = startMock(() => new Response(null, { status: 204 }));
    const client = clientFor(mock);

    const res = await client.deleteServerCatalog();

    expect(res).toBeUndefined();
    expect(mock.hits).toHaveLength(1);
  });

  test("keeps the raw body of a non-retryable error that is not JSON", async () => {
    const mock = startMock(() => new Response("<Error>denied</Error>", { status: 403 }));
    const client = clientFor(mock);

    let caught: unknown;
    try {
      await client.getApp();
    } catch (error) {
      caught = error;
    }

    expect((caught as SmsApiError).status).toBe(403);
    expect((caught as SmsApiError).body).toBe("<Error>denied</Error>");
  });

  test("round-trips an oversized JSON payload without truncation", async () => {
    const big = "x".repeat(200_000);
    const mock = startMock(() => json({ appSummary: { description: big } }));
    const client = clientFor(mock);

    const res = await client.createApp({ description: big });

    expect(res.appSummary?.description).toHaveLength(200_000);
    expect(mock.hits[0]?.body).toContain(big.slice(0, 64));
  });

  test("treats a JSON-RPC error body delivered with 200 as data", async () => {
    const mock = startMock(() =>
      json({ __type: "InvalidParameterException", message: "bad app id" })
    );
    const client = clientFor(mock);

    const res = (await client.getApp({ appId: "app-1" })) as { __type?: string };

    expect(res.__type).toBe("InvalidParameterException");
  });
});

describe("chaos: aborts and timeouts", () => {
  test("aborts a hanging request when the per-request timeout elapses", async () => {
    const mock = startMock(async () => {
      await Bun.sleep(250);
      return json({});
    });
    const client = clientFor(mock, { timeoutMs: 25, maxRetries: 0 });

    await expect(client.getServers()).rejects.toThrow();
    expect(mock.hits).toHaveLength(1);
  });

  test("retries after a timeout and succeeds on the fast second attempt", async () => {
    const mock = startMock(async (_hit, index) => {
      if (index === 0) {
        await Bun.sleep(250);
      }
      return json({ serverList: [{ serverId: "s-1" }] });
    });
    const client = clientFor(mock, { timeoutMs: 25, maxRetries: 1 });

    const res = await client.getServers();

    expect(res.serverList?.[0]?.serverId).toBe("s-1");
    expect(mock.hits).toHaveLength(2);
  });

  test("stops an in-flight request when the caller's signal aborts", async () => {
    const mock = startMock(async () => {
      await Bun.sleep(250);
      return json({});
    });
    const controller = new AbortController();
    const client = clientFor(mock, { timeoutMs: 2_000, maxRetries: 0 });

    const pending = client.getApp({}, { signal: controller.signal });
    setTimeout(() => controller.abort(), 20);

    await expect(pending).rejects.toThrow();
    expect(mock.hits).toHaveLength(1);
  });

  test("sends nothing when the caller's signal is already aborted", async () => {
    const mock = startMock(() => json({}));
    const controller = new AbortController();
    controller.abort();
    const client = clientFor(mock, { timeoutMs: 2_000, maxRetries: 2 });

    await expect(client.getApp({}, { signal: controller.signal })).rejects.toThrow(/aborted/);
    expect(mock.hits).toHaveLength(0);
  });

  test("honours a client-level signal that is already aborted", async () => {
    const mock = startMock(() => json({}));
    const controller = new AbortController();
    controller.abort();
    const client = clientFor(mock, { signal: controller.signal, maxRetries: 2 });

    await expect(client.listApps()).rejects.toThrow(/aborted/);
    expect(mock.hits).toHaveLength(0);
  });
});

describe("chaos: concurrency", () => {
  test("serves interleaved requests independently under concurrent load", async () => {
    const mock = startMock(async (hit) => {
      await Bun.sleep(5);
      const target = hit.target ?? "";
      return json({ echo: target.slice(target.indexOf(".") + 1) });
    });
    const client = clientFor(mock);

    const results = await Promise.all([
      client.getApp({ appId: "a" }),
      client.getConnectors({ maxResults: 1 }),
      client.listApps(),
      client.getServers({ nextToken: "n" }),
    ]);

    expect(results.map(echoOf)).toEqual(["GetApp", "GetConnectors", "ListApps", "GetServers"]);
    expect(mock.hits).toHaveLength(4);
    expect(new Set(mock.hits.map((h) => h.target)).size).toBe(4);
  });

  test("keeps one retry budget per call when several calls fail together", async () => {
    const mock = startMock((hit, index) => {
      if (index < 2) return new Response("busy", { status: 503 });
      return json({ echo: hit.target });
    });
    const client = clientFor(mock, { maxRetries: 1 });

    const results = await Promise.all([client.listApps(), client.getServers()]);

    expect(results).toHaveLength(2);
    expect(mock.hits).toHaveLength(4);
  });
});

describe("chaos: edge cases", () => {
  test("falls back to linear backoff when Retry-After is an HTTP date", async () => {
    const mock = startMock((_hit, index) =>
      index === 0
        ? new Response("slow down", {
            status: 429,
            headers: { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" },
          })
        : json({ apps: [] })
    );
    const client = clientFor(mock, { maxRetries: 2 });

    const started = Date.now();
    const res = await client.listApps();

    expect(res.apps).toEqual([]);
    expect(mock.hits).toHaveLength(2);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("resolves undefined for an empty 200 body on a paginated call", async () => {
    const mock = startMock(() => new Response("", { status: 200 }));
    const client = clientFor(mock);

    const res = await client.getConnectors({ maxResults: 1 });

    expect(res).toBeUndefined();
    expect(mock.hits[0]?.target).toBe(`${TARGET_PREFIX}.GetConnectors`);
  });

  test("does not retry a 404 and keeps the parsed error body", async () => {
    const mock = startMock(() => json({ __type: "ResourceNotFound", message: "gone" }, 404));
    const client = clientFor(mock, { maxRetries: 2 });

    let caught: unknown;
    try {
      await client.getReplicationRuns({ replicationJobId: "missing" });
    } catch (error) {
      caught = error;
    }

    expect((caught as SmsApiError).status).toBe(404);
    expect((caught as SmsApiError).body).toEqual({
      __type: "ResourceNotFound",
      message: "gone",
    });
    expect(mock.hits).toHaveLength(1);
  });

  test("drops pagination query parameters when the input omits them", async () => {
    const mock = startMock(() => json({ serverList: [] }));
    const client = clientFor(mock);

    await client.getServers({});

    expect(mock.hits).toHaveLength(1);
    expect(mock.hits[0]?.body).toBe("{}");
  });

  test("recovers from a 503 storm on the last allowed attempt", async () => {
    const mock = startMock((_hit, index) =>
      index < 3 ? new Response("", { status: 503 }) : json({ replicationRunId: "run-1" })
    );
    const client = clientFor(mock, { maxRetries: 3 });

    const res = await client.startOnDemandReplicationRun({ replicationJobId: "job-1" });

    expect(res.replicationRunId).toBe("run-1");
    expect(mock.hits).toHaveLength(4);
  });
});
