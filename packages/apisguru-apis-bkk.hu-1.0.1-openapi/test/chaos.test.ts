import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import {
  hangUntilAborted,
  jsonResponse,
  seededSequence,
  startChaosServer,
  type ChaosRequest,
  type ChaosServer,
} from "./chaos-server";

const envelope = { code: 200, status: "OK", text: "OK", version: 3, data: { class: "entry" } };

describe("chaos: retry and backoff against a live stateful mock", () => {
  let server: ChaosServer;
  const hits = new Map<string, number>();

  function hit(request: ChaosRequest): number {
    const key = `${request.pathname}?${request.search.get("appVersion") ?? ""}`;
    const next = (hits.get(key) ?? 0) + 1;
    hits.set(key, next);
    return next;
  }

  beforeAll(() => {
    server = startChaosServer({
      plan: (request) => {
        const marker = request.search.get("appVersion");
        const count = hit(request);
        switch (marker) {
          case "429-then-ok":
            return count <= 2
              ? jsonResponse({ message: "slow down" }, 429, { "Retry-After": "0" })
              : jsonResponse(envelope);
          case "503-then-ok":
            return count <= 2 ? jsonResponse({ message: "down" }, 503) : jsonResponse(envelope);
          case "502-always":
            return jsonResponse({ message: "bad gateway" }, 502);
          case "504-once":
            return count === 1 ? jsonResponse({ message: "timeout" }, 504) : jsonResponse(envelope);
          case "malformed":
            return new Response("{not-json", { status: 200 });
          case "204":
            return new Response(null, { status: 204 });
          case "hang":
            return hangUntilAborted(undefined);
          default:
            return jsonResponse({ result: "OK" });
        }
      },
    });
  });

  afterAll(async () => {
    await server.close();
  });

  test("mock server answers the health probe over real HTTP", async () => {
    const client = new OrchidClient({ baseUrl: server.url, fetch: server.fetch, maxRetries: 0 });
    const result = await client.getStatistics({ dialect: "otp" });
    expect(JSON.stringify(result)).toBe("{\"result\":\"OK\"}");
    const last = server.requests[server.requests.length - 1];
    expect(last?.pathname).toBe("/otp/api/where/statistics");
  });

  test("429 with Retry-After backs off and then succeeds", async () => {
    const client = new OrchidClient({
      baseUrl: server.url,
      fetch: server.fetch,
      baseDelayMs: 1,
      maxRetries: 3,
    });
    const before = server.requests.length;
    const result = await client.getMetadata({ dialect: "otp", appVersion: "429-then-ok" });
    expect(JSON.stringify(result)).toBe(JSON.stringify(envelope));
    expect(server.requests.length - before).toBe(3);
  });

  test("503 transient outage is retried until the mock recovers", async () => {
    const client = new OrchidClient({
      baseUrl: server.url,
      fetch: server.fetch,
      baseDelayMs: 1,
      maxRetries: 3,
    });
    const before = server.requests.length;
    const result = await client.getReferences({ dialect: "otp", appVersion: "503-then-ok" });
    expect(JSON.stringify(result)).toBe(JSON.stringify(envelope));
    expect(server.requests.length - before).toBe(3);
  });

  test("504 is retried once and then resolves", async () => {
    const client = new OrchidClient({
      baseUrl: server.url,
      fetch: server.fetch,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    const before = server.requests.length;
    const result = await client.getBicycleRentalStations({ dialect: "otp", appVersion: "504-once" });
    expect(JSON.stringify(result)).toBe(JSON.stringify(envelope));
    expect(server.requests.length - before).toBe(2);
  });

  test("exhausted 502 retries surface ApiError with the status", async () => {
    const client = new OrchidClient({
      baseUrl: server.url,
      fetch: server.fetch,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    const before = server.requests.length;
    const error = await client
      .getStatistics({ dialect: "otp", appVersion: "502-always" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(502);
    }
    expect(server.requests.length - before).toBe(3);
  });

  test("malformed JSON on a 200 response is rejected", async () => {
    const client = new OrchidClient({ baseUrl: server.url, fetch: server.fetch, maxRetries: 0 });
    const error = await client
      .getStatistics({ dialect: "otp", appVersion: "malformed" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
    }
  });

  test("empty 204 response resolves to undefined", async () => {
    const client = new OrchidClient({ baseUrl: server.url, fetch: server.fetch, maxRetries: 0 });
    const result = await client.getStatistics({ dialect: "otp", appVersion: "204" });
    expect(result).toBeUndefined();
  });

  test("a hanging response is aborted by the per-attempt timeout", async () => {
    const client = new OrchidClient({
      baseUrl: server.url,
      fetch: server.fetch,
      timeoutMs: 25,
      maxRetries: 0,
    });
    const started = Date.now();
    const error = await client
      .getStatistics({ dialect: "otp", appVersion: "hang" })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(Date.now() - started).toBeLessThan(2000);
  });

  test("caller signal aborts a hanging request", async () => {
    const controller = new AbortController();
    const client = new OrchidClient({
      baseUrl: server.url,
      fetch: server.fetch,
      timeoutMs: 5000,
      maxRetries: 0,
    });
    const pending = client.getStatistics(
      { dialect: "otp", appVersion: "hang" },
      { signal: controller.signal }
    );
    setTimeout(() => controller.abort(), 20);
    const error = await pending.catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
  });

  test("MCP tool surfaces chaos failures as structured errors", async () => {
    const mcp = createMcpServer(
      new OrchidClient({ baseUrl: server.url, fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 })
    );
    const result = await mcp.callTool("get_statistics", {
      dialect: "otp",
      appVersion: "502-always",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("502:")).toBe(true);
  });

  test("seeded chaos sequences are deterministic across runs", () => {
    const first = seededSequence(7, 8);
    expect(first).toEqual(seededSequence(7, 8));
    expect(first).toHaveLength(8);
    expect(seededSequence(8, 8)).not.toEqual(first);
  });
});
