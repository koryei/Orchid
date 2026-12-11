import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { AbortError, ApiError, OrchidClient, createMcpServer } from "../src/index";
import { RESOURCE_GROUP, SUB_ID } from "./fixtures";
import { type MockServer, startMockServer } from "./mock-server";

let mock: MockServer;

beforeEach(() => {
  mock = startMockServer();
});

afterEach(() => {
  mock.stop();
});

function clientFor(extra: { maxRetries?: number; timeoutMs?: number; baseDelayMs?: number } = {}): OrchidClient {
  return new OrchidClient({
    baseUrl: mock.baseUrl,
    subscriptionId: SUB_ID,
    baseDelayMs: 1,
    maxRetries: extra.maxRetries ?? 2,
    timeoutMs: extra.timeoutMs ?? 1_000,
  });
}

const params = (serverName: string): { resourceGroupName: string; serverName: string } => ({
  resourceGroupName: RESOURCE_GROUP,
  serverName,
});

describe("chaos: rate limiting", () => {
  test("429 with Retry-After is retried once and then succeeds", async () => {
    const result = await clientFor().getServer(params("rateLimit"));
    expect(result.name).toBe("ratelimit");
    expect(mock.hits("ratelimit")).toBe(2);
  });

  test("429 without Retry-After falls back to exponential backoff", async () => {
    const result = await clientFor().getServer(params("rateLimitNoHeader"));
    expect(result.name).toBe("ratelimitnoheader");
    expect(mock.hits("ratelimitnoheader")).toBe(2);
  });

  test("a burst of three 429s is absorbed when retries allow it", async () => {
    const client = clientFor({ maxRetries: 3 });
    const result = await client.getServer(params("burst"));
    expect(result.name).toBe("burst");
    expect(mock.hits("burst")).toBe(4);
  });

  test("exhausted 429 retries surface an ApiError with the server body", async () => {
    const client = clientFor({ maxRetries: 1 });
    const error = await client.getServer(params("rateLimitForever")).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "TooManyRequests" });
    }
    expect(mock.hits("ratelimitforever")).toBe(2);
  });

  test("zero retries means the first 429 is final", async () => {
    const client = clientFor({ maxRetries: 0 });
    await expect(client.getServer(params("rateLimitForever"))).rejects.toThrow("HTTP 429");
    expect(mock.hits("ratelimitforever")).toBe(1);
  });
});

describe("chaos: transient outages", () => {
  test("502, 503 and 504 are retried until the service recovers", async () => {
    const client = clientFor({ maxRetries: 3 });
    const result = await client.getServer(params("flaky"));
    expect(result.name).toBe("flaky");
    expect(mock.hits("flaky")).toBe(4);
  });

  test("persistent 503 exhausts retries and reports the status", async () => {
    const client = clientFor({ maxRetries: 2 });
    const error = await client.getServer(params("always503")).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(mock.hits("always503")).toBe(3);
  });

  test("404 is never retried", async () => {
    const client = clientFor({ maxRetries: 3 });
    await expect(client.getServer(params("notFound"))).rejects.toThrow("HTTP 404");
    expect(mock.hits("notfound")).toBe(1);
  });

  test("401 is never retried", async () => {
    const client = clientFor({ maxRetries: 3 });
    await expect(client.getServer(params("unauthorized"))).rejects.toThrow("HTTP 401");
    expect(mock.hits("unauthorized")).toBe(1);
  });
});

describe("chaos: timeouts and cancellation", () => {
  test("a hanging server trips the per-attempt timeout without retrying", async () => {
    const client = clientFor({ timeoutMs: 25, maxRetries: 3 });
    const error = await client.getServer(params("hang")).catch((err: unknown) => err);
    expect(error instanceof AbortError).toBe(true);
    if (error instanceof AbortError) {
      expect(error.message).toBe("Request timed out");
    }
    expect(mock.hits("hang")).toBe(1);
  });

  test("an already aborted caller signal short-circuits the request", async () => {
    const controller = new AbortController();
    controller.abort();
    const client = clientFor({ timeoutMs: 1_000 });
    const error = await client.getServer(params("ok"), { signal: controller.signal }).catch((err: unknown) => err);
    expect(error instanceof AbortError).toBe(true);
    if (error instanceof AbortError) {
      expect(error.message).toBe("Request aborted by caller");
    }
  });

  test("aborting mid-flight rejects with the caller abort message", async () => {
    const controller = new AbortController();
    const client = clientFor({ timeoutMs: 5_000, maxRetries: 0 });
    setTimeout(() => controller.abort(), 10);
    const error = await client.getServer(params("hang"), { signal: controller.signal }).catch((err: unknown) => err);
    expect(error instanceof AbortError).toBe(true);
    if (error instanceof AbortError) {
      expect(error.message).toBe("Request aborted by caller");
    }
  });
});

describe("chaos: malformed and empty bodies", () => {
  test("malformed JSON on a 200 becomes an ApiError", async () => {
    const client = clientFor({ maxRetries: 0 });
    await expect(client.getServer(params("malformed"))).rejects.toThrow("Malformed JSON response");
  });

  test("malformed JSON on an error status is preserved as redacted text", async () => {
    const client = clientFor({ maxRetries: 0 });
    const error = await client.getServer(params("malformedError")).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe('{"broken":');
    }
  });

  test("empty 204 responses resolve to undefined", async () => {
    const client = clientFor();
    const result = await client.deleteDatabase({ ...params("noContent"), childName: "noContent" });
    expect(result).toBeUndefined();
  });

  test("empty 202 responses resolve to undefined for long running operations", async () => {
    const client = clientFor();
    await expect(client.restartServer(params("accepted"))).resolves.toBeUndefined();
  });

  test("empty 200 bodies resolve to undefined instead of throwing", async () => {
    const client = clientFor();
    expect(await client.getServer(params("emptyOk"))).toBeUndefined();
  });

  test("a 204 list response is tolerated", async () => {
    const client = clientFor();
    expect(await client.listReplicas(params("noContent"))).toBeUndefined();
    expect(mock.hits("nocontent")).toBe(1);
  });
});

describe("chaos: MCP surface", () => {
  test("MCP tool reports exhausted retries as a tool error with the status prefix", async () => {
    const server = createMcpServer(clientFor({ maxRetries: 0 }));
    const result = await server.callTool("servers_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serverName: "ratelimitforever",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("MCP schema rejection happens before any network call", async () => {
    const server = createMcpServer(clientFor());
    const result = await server.callTool("servers_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serverName: "AB",
    });
    expect(result.isError).toBe(true);
    expect(mock.total()).toBe(0);
  });

  test("MCP tool succeeds against a recovering server", async () => {
    const server = createMcpServer(clientFor());
    const result = await server.callTool("servers_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serverName: "ratelimit",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe("ratelimit");
  });
});

describe("chaos: concurrency", () => {
  test("eight concurrent requests against a healthy server all succeed", async () => {
    const client = clientFor();
    const results = await Promise.all(
      Array.from({ length: 8 }, (_item, index) => client.getServer(params(`ok${index}`)))
    );
    expect(results).toHaveLength(8);
    expect(mock.total()).toBe(8);
  });

  test("concurrent retries do not corrupt per-request state", async () => {
    const client = clientFor({ maxRetries: 6 });
    const results = await Promise.all(Array.from({ length: 4 }, () => client.getServer(params("burst"))));
    expect(results).toHaveLength(4);
    expect(results.every((result) => result.name === "burst")).toBe(true);
    expect(mock.hits("burst")).toBeGreaterThanOrEqual(4);
  });
});
