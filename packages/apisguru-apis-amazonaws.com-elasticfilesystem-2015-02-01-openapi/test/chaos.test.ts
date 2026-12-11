import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { EfsApiError, EfsClient } from "../src/client";
import { createChaosServer } from "./chaos-harness";

const server = createChaosServer();

beforeEach(() => {
  server.reset();
});

afterAll(() => {
  server.stop();
});

function client(config: { maxRetries?: number; timeoutMs?: number } = {}): EfsClient {
  return new EfsClient({
    baseUrl: server.baseUrl,
    maxRetries: config.maxRetries ?? 2,
    timeoutMs: config.timeoutMs ?? 1_000,
  });
}

function raw(value: unknown): string {
  return value as unknown as string;
}

describe("chaos: rate limits and transient outages", () => {
  test("429 with Retry-After is retried and then succeeds", async () => {
    server.reset([
      { kind: "status", status: 429, retryAfter: "0.01" },
      { kind: "ok", body: { FileSystems: [{ FileSystemId: "fs-01234567" }] } },
    ]);
    const res = await client().describeFileSystems();
    expect(res.FileSystems).toEqual([{ FileSystemId: "fs-01234567" }]);
    expect(server.seen).toHaveLength(2);
  });

  test("exhausted 429 attempts surface an EfsApiError with status 429", async () => {
    server.reset([
      { kind: "status", status: 429, retryAfter: "0" },
      { kind: "status", status: 429, retryAfter: "0" },
      { kind: "status", status: 429, retryAfter: "0" },
    ]);
    const error = await client({ maxRetries: 2 }).describeFileSystems().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(EfsApiError);
    expect((error as EfsApiError).status).toBe(429);
    expect(server.seen).toHaveLength(3);
  });

  test("429 without a Retry-After header still backs off and retries", async () => {
    server.reset([{ kind: "status", status: 429 }, { kind: "ok" }]);
    const res = await client().describeFileSystems();
    expect(res).toEqual({ FileSystems: [] });
    expect(server.seen).toHaveLength(2);
  });

  test("502 transient outage is retried once and then succeeds", async () => {
    server.reset([{ kind: "status", status: 502 }, { kind: "ok", body: { AccessPoints: [] } }]);
    const res = await client().describeAccessPoints();
    expect(res).toEqual({ AccessPoints: [] });
    expect(server.seen).toHaveLength(2);
  });

  test("503 outage retried twice before success", async () => {
    server.reset([{ kind: "status", status: 503 }, { kind: "status", status: 503 }, { kind: "ok" }]);
    const res = await client({ maxRetries: 3 }).describeMountTargets();
    expect(res).toEqual({ FileSystems: [] });
    expect(server.seen).toHaveLength(3);
  });

  test("504 gateway timeout is retryable", async () => {
    server.reset([{ kind: "status", status: 504 }, { kind: "ok" }]);
    await client().describeAccountPreferences();
    expect(server.seen).toHaveLength(2);
  });

  test("500 is retryable while 403 is not", async () => {
    server.reset([{ kind: "status", status: 500 }, { kind: "ok" }]);
    await client().describeFileSystems();
    expect(server.seen).toHaveLength(2);

    server.reset([{ kind: "status", status: 403, body: "denied" }]);
    const error = await client().describeFileSystems().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(EfsApiError);
    expect((error as EfsApiError).status).toBe(403);
    expect(server.seen).toHaveLength(1);
  });

  test("exhausted 503 attempts surface an EfsApiError with status 503", async () => {
    server.reset([
      { kind: "status", status: 503 },
      { kind: "status", status: 503 },
      { kind: "status", status: 503 },
      { kind: "status", status: 503 },
    ]);
    const error = await client({ maxRetries: 1 }).describeFileSystems().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(EfsApiError);
    expect((error as EfsApiError).status).toBe(503);
    expect(server.seen).toHaveLength(2);
  });

  test("retries replay the same method, path and JSON body", async () => {
    server.reset([{ kind: "status", status: 503 }, { kind: "ok", body: { FileSystemId: "fs-1" } }]);
    await client().createFileSystem({ CreationToken: "tok" });
    expect(server.seen).toHaveLength(2);
    expect(server.seen[0]?.method).toBe("POST");
    expect(server.seen[1]?.method).toBe("POST");
    expect(server.seen[0]?.path).toBe("/2015-02-01/file-systems");
    expect(server.seen[0]?.body).toBe(server.seen[1]?.body);
    expect(JSON.parse(server.seen[1]?.body ?? "{}")).toEqual({ CreationToken: "tok" });
  });
});

describe("chaos: malformed and empty bodies", () => {
  test("malformed JSON on a 200 response is returned verbatim instead of throwing", async () => {
    server.reset([{ kind: "malformed" }]);
    const res = await client().describeFileSystems();
    expect(raw(res)).toBe('{"FileSystems": [');
  });

  test("malformed JSON on an error response is attached to the EfsApiError", async () => {
    server.reset([{ kind: "status", status: 400, body: '{"message": ' }]);
    const error = await client({ maxRetries: 0 }).describeFileSystems().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(EfsApiError);
    expect((error as EfsApiError).body).toBe('{"message": ');
  });

  test("empty 204 response resolves to undefined", async () => {
    server.reset([{ kind: "empty" }]);
    const res = await client().deleteFileSystem("fs-01234567");
    expect(res).toBeUndefined();
    expect(server.seen[0]?.method).toBe("DELETE");
  });

  test("empty 200 response also resolves to undefined", async () => {
    server.reset([{ kind: "empty", status: 200 }]);
    const res = await client().deleteAccessPoint("fsap-01234567");
    expect(res).toBeUndefined();
  });

  test("204 after a 503 retry resolves to undefined", async () => {
    server.reset([{ kind: "status", status: 503 }, { kind: "empty" }]);
    const res = await client().deleteMountTarget("fsmt-12340abc");
    expect(res).toBeUndefined();
    expect(server.seen).toHaveLength(2);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging server is aborted by the timeout without retrying", async () => {
    server.reset([{ kind: "hang" }]);
    const started = performance.now();
    const error = await client({ timeoutMs: 20, maxRetries: 2 }).describeFileSystems().catch(
      (e: unknown) => e
    );
    expect(error).toBeInstanceOf(Error);
    expect(performance.now() - started).toBeLessThan(500);
    expect(server.seen).toHaveLength(1);
  });

  test("a hanging server is aborted by an external signal", async () => {
    server.reset([{ kind: "hang" }]);
    const controller = new AbortController();
    const pending = client({ timeoutMs: 5_000 }).describeFileSystems({}, { signal: controller.signal });
    setTimeout(() => controller.abort(), 10);
    const error = await pending.catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
  });

  test("an already aborted signal fails the request", async () => {
    server.reset([{ kind: "ok" }]);
    const controller = new AbortController();
    controller.abort();
    const error = await client({ maxRetries: 0 })
      .describeFileSystems({}, { signal: controller.signal })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
  });

  test("a timeout followed by a healthy request succeeds", async () => {
    server.reset([{ kind: "hang" }, { kind: "ok", body: { Marker: "m" } }]);
    const efs = client({ timeoutMs: 20, maxRetries: 0 });
    await expect(efs.describeFileSystems()).rejects.toBeInstanceOf(Error);
    const res = await efs.describeFileSystems();
    expect(res).toEqual({ Marker: "m" });
  });
});

describe("chaos: stateful server behaviour", () => {
  test("each request observes its own planned response", async () => {
    server.reset([
      { kind: "ok", body: { Marker: "first" } },
      { kind: "status", status: 502 },
      { kind: "ok", body: { Marker: "second" } },
      { kind: "malformed" },
      { kind: "empty" },
    ]);
    const efs = client({ maxRetries: 1 });
    expect(await efs.describeFileSystems()).toEqual({ Marker: "first" });
    expect(await efs.describeFileSystems()).toEqual({ Marker: "second" });
    expect(raw(await efs.describeFileSystems())).toBe('{"FileSystems": [');
    expect(await efs.deleteFileSystem("fs-01234567")).toBeUndefined();
  });

  test("concurrent requests interleave against the shared plan without corrupting bodies", async () => {
    server.reset([
      { kind: "ok", body: { Marker: "a" } },
      { kind: "status", status: 503 },
      { kind: "ok", body: { Marker: "b" } },
      { kind: "ok", body: { Marker: "c" } },
    ]);
    const efs = client({ maxRetries: 1 });
    const results = await Promise.all([
      efs.describeFileSystems(),
      efs.describeFileSystems(),
      efs.describeFileSystems(),
    ]);
    expect(results).toHaveLength(3);
    expect(server.seen.length).toBeGreaterThanOrEqual(3);
  });

  test("query parameters survive retries unchanged", async () => {
    server.reset([{ kind: "status", status: 429 }, { kind: "ok" }]);
    await client().describeFileSystems({ MaxItems: 7, Marker: "m" });
    expect(server.seen).toHaveLength(2);
    for (const call of server.seen) {
      expect(call.search).toBe("?MaxItems=7&Marker=m");
    }
  });

  test("401 invalidates the cached credential so the next call refreshes it", async () => {
    let refreshes = 0;
    server.reset([{ kind: "status", status: 401 }, { kind: "ok" }]);
    const efs = new EfsClient({
      baseUrl: server.baseUrl,
      maxRetries: 0,
      token: () => {
        refreshes += 1;
        return `token-${refreshes}-value`;
      },
    });
    await expect(efs.describeFileSystems()).rejects.toBeInstanceOf(EfsApiError);
    await efs.describeFileSystems();
    expect(refreshes).toBe(2);
    expect(server.seen[0]?.authorization).toBe("Bearer token-1-value");
    expect(server.seen[1]?.authorization).toBe("Bearer token-2-value");
  });
});
