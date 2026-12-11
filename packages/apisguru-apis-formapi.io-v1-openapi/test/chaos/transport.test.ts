import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, DocspringClient } from "../../src/client";
import { startChaosServer, type ChaosServer } from "./mock-server";

let active: ChaosServer | null = null;

function serve(
  script: Parameters<typeof startChaosServer>[0]
): ChaosServer {
  active = startChaosServer(script);
  return active;
}

afterEach(() => {
  active?.stop();
  active = null;
});

describe("chaos: rate limiting and transient outages", () => {
  test("429 honours Retry-After seconds before succeeding", async () => {
    const server = serve((_request, call) =>
      call === 1
        ? { kind: "json", status: 429, body: { message: "rate limited" }, headers: { "Retry-After": "1" } }
        : { kind: "json", status: 200, body: { status: "success" } }
    );
    const client = new DocspringClient({
      baseUrl: server.baseUrl,
      baseDelayMs: 1,
      maxRetries: 2,
      timeoutMs: 5000,
    });
    const started = Date.now();
    const result = await client.testAuthentication();
    const elapsed = Date.now() - started;
    expect(result.status).toBe("success");
    expect(server.requests).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(900);
  });

  test("429 without Retry-After falls back to exponential backoff", async () => {
    const server = serve((_request, call) =>
      call <= 2
        ? { kind: "json", status: 429, body: { message: "slow down" } }
        : { kind: "json", status: 200, body: [{ id: "tpl_1" }] }
    );
    const client = new DocspringClient({
      baseUrl: server.baseUrl,
      baseDelayMs: 2,
      maxRetries: 3,
      retryStrategy: "exponential",
    });
    const templates = await client.listTemplates();
    expect(templates).toHaveLength(1);
    expect(server.requests).toHaveLength(3);
  });

  test("502 badge gateway errors are retried until success", async () => {
    const server = serve((_request, call) =>
      call === 1
        ? { kind: "json", status: 502, body: { error: "bad gateway" } }
        : { kind: "json", status: 200, body: { status: "success" } }
    );
    const client = new DocspringClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 2 });
    expect(await client.testAuthentication()).toEqual({ status: "success" });
    expect(server.requests).toHaveLength(2);
  });

  test("503 service unavailable is retried with fixed backoff", async () => {
    const server = serve((_request, call) =>
      call === 1
        ? { kind: "json", status: 503, body: { error: "unavailable" } }
        : { kind: "json", status: 200, body: [{ id: "fld_1", name: "F", path: "/" }] }
    );
    const client = new DocspringClient({
      baseUrl: server.baseUrl,
      baseDelayMs: 1,
      maxRetries: 2,
      retryStrategy: "fixed",
    });
    const folders = await client.listFolders();
    expect(folders[0]?.id).toBe("fld_1");
    expect(server.requests).toHaveLength(2);
  });

  test("504 gateway timeout is retried", async () => {
    const server = serve((_request, call) =>
      call === 1
        ? { kind: "json", status: 504, body: { error: "timeout" } }
        : { kind: "json", status: 200, body: { status: "success" } }
    );
    const client = new DocspringClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 1 });
    expect(await client.testAuthentication()).toEqual({ status: "success" });
  });

  test("exhausted retries surface the last ApiError with status and body", async () => {
    const server = serve(() => ({ kind: "json", status: 503, body: { error: "down" } }));
    const client = new DocspringClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.getTemplate("tpl_1").catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(server.requests).toHaveLength(3);
  });

  test("500 is not retried", async () => {
    const server = serve(() => ({ kind: "json", status: 500, body: { error: "boom" } }));
    const client = new DocspringClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.testAuthentication()).rejects.toThrow("HTTP 500");
    expect(server.requests).toHaveLength(1);
  });
});

describe("chaos: timeouts, malformed payloads and empty bodies", () => {
  test("a hanging response is aborted by the per-attempt timeout", async () => {
    const server = serve(() => ({ kind: "hang" }));
    const client = new DocspringClient({
      baseUrl: server.baseUrl,
      maxRetries: 0,
      timeoutMs: 80,
    });
    const started = Date.now();
    await expect(client.testAuthentication()).rejects.toThrow();
    expect(Date.now() - started).toBeLessThan(3000);
  });

  test("a timeout on the first attempt is retried and then succeeds", async () => {
    const server = serve((_request, call) =>
      call === 1
        ? { kind: "hang" }
        : { kind: "json", status: 200, body: { status: "success" } }
    );
    const client = new DocspringClient({
      baseUrl: server.baseUrl,
      baseDelayMs: 1,
      maxRetries: 1,
      timeoutMs: 80,
    });
    expect(await client.testAuthentication()).toEqual({ status: "success" });
    expect(server.requests).toHaveLength(2);
  });

  test("caller AbortController cancels an in-flight request", async () => {
    const server = serve(() => ({ kind: "hang" }));
    const controller = new AbortController();
    const client = new DocspringClient({
      baseUrl: server.baseUrl,
      maxRetries: 2,
      timeoutMs: 5000,
    });
    setTimeout(() => controller.abort(), 30);
    const started = Date.now();
    await expect(
      client.listFolders({}, { signal: controller.signal })
    ).rejects.toThrow();
    expect(Date.now() - started).toBeLessThan(3000);
  });

  test("malformed JSON on a 200 response is an ApiError", async () => {
    const server = serve(() => ({ kind: "raw", status: 200, body: "{not-json" }));
    const client = new DocspringClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    const error = await client.listTemplates().catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.status).toBe(200);
    }
  });

  test("malformed JSON on an error response keeps the raw text body", async () => {
    const server = serve(() => ({ kind: "raw", status: 400, body: "<html>bad</html>" }));
    const client = new DocspringClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    const error = await client.testAuthentication().catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<html>bad</html>");
    }
  });

  test("empty 204 responses resolve to undefined", async () => {
    const server = serve(() => ({ kind: "empty", status: 204 }));
    const client = new DocspringClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    const result = await client.expireSubmission("sub_1");
    expect(result as unknown).toBeUndefined();
    expect(server.requests[0]?.method).toBe("DELETE");
    expect(server.requests[0]?.pathname).toBe("/api/v1/submissions/sub_1");
  });

  test("empty 200 bodies resolve to undefined", async () => {
    const server = serve(() => ({ kind: "raw", status: 200, body: "" }));
    const client = new DocspringClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    expect(await client.getPresignUrl() as unknown).toBeUndefined();
  });
});
