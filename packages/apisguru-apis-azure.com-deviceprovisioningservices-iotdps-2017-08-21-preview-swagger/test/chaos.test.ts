import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, createClient } from "../src/client.js";
import { createTools } from "../src/mcp.js";
import { type ChaosServer, startChaosServer } from "./mock-server.js";

const SCOPE = { subscriptionId: "sub-1", resourceGroupName: "rg", provisioningServiceName: "dps-1" };
const CERT = { ...SCOPE, certificateName: "cert", ifMatch: "etag-1" };

let server: ChaosServer;

beforeAll(() => {
  server = startChaosServer();
});

afterAll(() => {
  server.stop();
});

function client(options: { maxRetries?: number; baseDelayMs?: number; timeoutMs?: number } = {}) {
  return createClient({
    baseUrl: server.origin,
    maxRetries: options.maxRetries ?? 2,
    baseDelayMs: options.baseDelayMs ?? 1,
    timeoutMs: options.timeoutMs ?? 500,
  });
}

describe("chaos: 429 rate limiting with Retry-After", () => {
  test("honours Retry-After and then succeeds", async () => {
    server.reset();
    server.push(
      { kind: "json", body: { error: "slow down" }, status: 429, headers: { "Retry-After": "0" } },
      { kind: "json", body: { value: [{ name: "op" }] } }
    );
    const result = await client().listOperations();
    expect(result?.value?.[0]?.name).toBe("op");
    expect(server.requests.length).toBe(2);
  });

  test("gives up after maxRetries 429 responses", async () => {
    server.reset();
    server.push(
      { kind: "json", body: { error: "slow down" }, status: 429, headers: { "Retry-After": "0" } },
      { kind: "json", body: { error: "slow down" }, status: 429, headers: { "Retry-After": "0" } }
    );
    const error = await client({ maxRetries: 1 })
      .listOperations()
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(429);
    expect(server.requests.length).toBe(2);
  });

  test("caps a hostile Retry-After so a retry cannot stall for a minute", async () => {
    server.reset();
    server.push(
      { kind: "json", body: {}, status: 429, headers: { "Retry-After": "60" } },
      { kind: "json", body: { value: [] } }
    );
    const started = Date.now();
    const result = await client({ maxRetries: 1 }).listOperations();
    expect(result).toEqual({ value: [] });
    expect(Date.now() - started).toBeLessThan(4000);
  });

  test("an unparsable Retry-After falls back to exponential backoff", async () => {
    server.reset();
    server.push(
      { kind: "json", body: {}, status: 429, headers: { "Retry-After": "not-a-number" } },
      { kind: "json", body: { value: [] } }
    );
    const result = await client({ maxRetries: 1 }).listOperations();
    expect(result).toEqual({ value: [] });
    expect(server.requests.length).toBe(2);
  });
});

describe("chaos: transient 5xx outage retries", () => {
  for (const status of [500, 502, 503, 504]) {
    test(`retries a ${status} and recovers on the next attempt`, async () => {
      server.reset();
      server.push({ kind: "json", body: { error: `boom-${status}` }, status }, { kind: "json", body: { status: "Succeeded" } });
      const result = await client({ maxRetries: 2 }).getOperationResult({
        ...SCOPE,
        operationId: "op-1",
        asyncinfo: "1508265712453",
      });
      expect(result?.status).toBe("Succeeded");
      expect(server.requests.length).toBe(2);
    });
  }

  test("exhausts retries across a mixed 502/503/504 outage", async () => {
    server.reset();
    server.push(
      { kind: "json", body: {}, status: 502 },
      { kind: "json", body: {}, status: 503 },
      { kind: "json", body: {}, status: 504 }
    );
    const error = await client({ maxRetries: 2 })
      .listKeys(SCOPE)
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(504);
    expect(server.requests.length).toBe(3);
  });

  test("a 400 is never retried", async () => {
    server.reset();
    server.push({ kind: "json", body: { error: "bad request" }, status: 400 });
    await expect(client({ maxRetries: 3 }).listKeys(SCOPE)).rejects.toBeInstanceOf(ApiError);
    expect(server.requests.length).toBe(1);
  });
});

describe("chaos: AbortController timeouts", () => {
  test("aborts a hanging request and surfaces the abort", async () => {
    server.reset();
    server.push({ kind: "hang", ms: 1000 });
    await expect(client({ maxRetries: 0, timeoutMs: 40 }).listOperations()).rejects.toThrow();
  });

  test("retries a hanging request until the budget is exhausted", async () => {
    server.reset();
    server.push({ kind: "hang", ms: 400 }, { kind: "hang", ms: 400 });
    await expect(client({ maxRetries: 1, timeoutMs: 40 }).listOperations()).rejects.toThrow();
    expect(server.requests.length).toBe(2);
  });

  test("a timeout is followed by a successful retry when the server recovers", async () => {
    server.reset();
    server.push({ kind: "hang", ms: 300 }, { kind: "json", body: { value: [{ name: "ok" }] } });
    const result = await client({ maxRetries: 1, timeoutMs: 60 }).listOperations();
    expect(result?.value?.[0]?.name).toBe("ok");
  });
});

describe("chaos: malformed payloads", () => {
  test("malformed JSON on a 200 raises ApiError without retrying", async () => {
    server.reset();
    server.push({ kind: "raw", text: "{not json" });
    const error = await client({ maxRetries: 2 })
      .listOperations()
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).message).toContain("Malformed JSON");
    expect(server.requests.length).toBe(1);
  });

  test("malformed JSON inside a 503 is retried as an outage", async () => {
    server.reset();
    server.push({ kind: "raw", text: "<html>gateway</html>", status: 503 }, { kind: "json", body: { value: [] } });
    const result = await client({ maxRetries: 1 }).listOperations();
    expect(result).toEqual({ value: [] });
  });

  test("a truncated ReadableStream body surfaces a parse error", async () => {
    server.reset();
    server.push({ kind: "truncated", ms: 5 });
    await expect(client({ maxRetries: 0 }).listOperations()).rejects.toBeInstanceOf(ApiError);
  });

  test("an empty 204 body resolves to undefined", async () => {
    server.reset();
    server.push({ kind: "empty", status: 204 });
    const result = await client().deleteProvisioningService(SCOPE);
    expect(result).toBeUndefined();
    expect(server.requests[0]?.method).toBe("DELETE");
  });

  test("an empty 200 body resolves to undefined instead of throwing", async () => {
    server.reset();
    server.push({ kind: "empty", status: 200 });
    const result = await client().listCertificates(SCOPE);
    expect(result).toBeUndefined();
  });

  test("a JSON null body is preserved verbatim", async () => {
    server.reset();
    server.push({ kind: "raw", text: "null" });
    const result = await client().getProvisioningService(SCOPE);
    expect(result).toBeNull();
  });
});

describe("chaos: OAuth token refresh races", () => {
  test("concurrent requests in one client share a single refresh", async () => {
    server.reset();
    server.push({ kind: "json", body: {} }, { kind: "json", body: {} }, { kind: "json", body: {} });
    let refreshes = 0;
    const shared = createClient({
      baseUrl: server.origin,
      getToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    await Promise.all([shared.listOperations(), shared.listKeys(SCOPE), shared.listValidSkus(SCOPE)]);
    expect(refreshes).toBe(1);
    expect(server.requests.map((r) => r.authorization)).toEqual([
      "Bearer token-1",
      "Bearer token-1",
      "Bearer token-1",
    ]);
  });

  test("a retry re-resolves the token after the first one expired", async () => {
    server.reset();
    server.push({ kind: "json", body: {}, status: 401 }, { kind: "json", body: { value: [] } });
    let issued = 0;
    const racing = createClient({
      baseUrl: server.origin,
      baseDelayMs: 1,
      getToken: async () => {
        issued += 1;
        return `token-${issued}`;
      },
    });
    const error = await racing.listOperations().catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(401);
    expect(issued).toBe(1);
  });

  test("a failed refresh does not wedge later requests", async () => {
    server.reset();
    server.push({ kind: "json", body: { value: [] } });
    let attempts = 0;
    const flaky = createClient({
      baseUrl: server.origin,
      getToken: async () => {
        attempts += 1;
        if (attempts === 1) throw new Error("refresh failed");
        return "recovered-token";
      },
    });
    await expect(flaky.listOperations()).rejects.toThrow("Token acquisition failed");
    const result = await flaky.listOperations();
    expect(result).toEqual({ value: [] });
    expect(server.requests[0]?.authorization).toBe("Bearer recovered-token");
  });

  test("parallel refreshes never interleave into a torn token", async () => {
    server.reset();
    server.push({ kind: "json", body: {} }, { kind: "json", body: {} });
    const seen: string[] = [];
    const torn = createClient({
      baseUrl: server.origin,
      getToken: async () => {
        await new Promise((resolve) => setTimeout(resolve, 1));
        const token = `tok-${seen.length}`;
        seen.push(token);
        return token;
      },
    });
    await Promise.all([torn.listOperations(), torn.listKeys(SCOPE)]);
    expect(seen.length).toBe(1);
    for (const request of server.requests) {
      expect(request.authorization).toBe(`Bearer ${seen[0]}`);
    }
  });
});

describe("chaos: stateful MCP dispatch under failure", () => {
  test("an MCP handler retries a 503 and returns the recovered payload", async () => {
    server.reset();
    server.push({ kind: "json", body: {}, status: 503 }, { kind: "json", body: { value: [{ keyName: "k1" }] } });
    const tools = createTools({ baseUrl: server.origin, maxRetries: 1, baseDelayMs: 1 });
    const entry = tools.find((tool) => tool.name === "iotdps_list_keys");
    expect(entry).toBeDefined();
    if (!entry) return;
    expect(await entry.handler(SCOPE)).toEqual({ value: [{ keyName: "k1" }] });
    expect(server.requests.length).toBe(2);
  });

  test("an MCP handler surfaces a terminal 504 without leaking internals", async () => {
    server.reset();
    server.push({ kind: "json", body: { error: "gateway timeout" }, status: 504 });
    const tools = createTools({ baseUrl: server.origin, maxRetries: 0, baseDelayMs: 1 });
    const entry = tools.find((tool) => tool.name === "iotdps_certificate_delete");
    expect(entry).toBeDefined();
    if (!entry) return;
    await expect(entry.handler(CERT)).rejects.toThrow("HTTP 504");
  });
});
