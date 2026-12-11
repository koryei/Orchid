import { afterAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { countPath, jsonReply, startServer, stopServers } from "./mock-server";

afterAll(() => {
  stopServers();
});

describe("transient outage retries", () => {
  test("retries 502 and 504 before succeeding", async () => {
    const server = startServer((_request, call) => {
      if (call === 1) return jsonReply({ message: "bad gateway" }, 502);
      if (call === 2) return jsonReply({ message: "gateway timeout" }, 504);
      return jsonReply([{ id: 5 }]);
    });
    const client = new OrchidClient({ baseUrl: server.base, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.getProducts()).resolves.toEqual([{ id: 5 }]);
    expect(server.requests).toHaveLength(3);
  });

  test("surfaces 503 with the parsed error body after exhausting retries", async () => {
    const server = startServer(() => jsonReply({ message: "down" }, 503));
    const client = new OrchidClient({ baseUrl: server.base, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getOrders().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(server.requests).toHaveLength(2);
  });

  test("keeps the 429 status on the final response for the caller", async () => {
    const server = startServer(() => jsonReply({ message: "slow" }, 429, { "Retry-After": "0" }));
    const client = new OrchidClient({ baseUrl: server.base, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getPing().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
    }
  });

  test("accepts a Retry-After HTTP-date and still recovers", async () => {
    const past = new Date(Date.now() - 1000).toUTCString();
    const server = startServer((_request, call) =>
      call === 1 ? jsonReply({ message: "later" }, 429, { "Retry-After": past }) : jsonReply({ valid: true })
    );
    const client = new OrchidClient({ baseUrl: server.base, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getPing()).resolves.toEqual({ valid: true });
    expect(server.requests).toHaveLength(2);
  });

  test("retries a network failure and then succeeds", async () => {
    let calls = 0;
    const client = new OrchidClient({
      baseUrl: "http://127.0.0.1:1/elements/api-v2",
      baseDelayMs: 1,
      maxRetries: 1,
      fetch: async () => {
        calls += 1;
        if (calls === 1) {
          throw new TypeError("connection reset");
        }
        return new Response(JSON.stringify({ recovered: true }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      },
    });
    const result = await client.getObjects();
    expect(result).toEqual({ recovered: true } as unknown as string[]);
    expect(calls).toBe(2);
  });

  test("does not retry 4xx client errors", async () => {
    const server = startServer(() => jsonReply({ message: "bad token" }, 401));
    const client = new OrchidClient({ baseUrl: server.base, maxRetries: 3 });
    await expect(client.getPing()).rejects.toThrow("HTTP 401");
    expect(server.requests).toHaveLength(1);
  });

  test("Retry-After backoff is capped by maxDelayMs", async () => {
    const started = Date.now();
    const server = startServer((_request, call) =>
      call === 1 ? jsonReply({ message: "slow" }, 429, { "Retry-After": "60" }) : jsonReply({ valid: true })
    );
    const client = new OrchidClient({ baseUrl: server.base, maxDelayMs: 5, maxRetries: 2 });
    await expect(client.getPing()).resolves.toEqual({ valid: true });
    expect(Date.now() - started).toBeLessThan(2_000);
  });
});

describe("timeouts and aborts", () => {
  test("aborts a hung request when the per-attempt timeout elapses", async () => {
    const server = startServer(() => ({ status: 200, body: "{}", delayMs: 5_000 }));
    const client = new OrchidClient({ baseUrl: server.base, timeoutMs: 20, maxRetries: 0 });
    const error = await client.getPing().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(408);
      expect(error.message).toContain("timed out");
    }
  });

  test("times out while reading a slow body", async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode("{"));
      },
    });
    const client = new OrchidClient({
      fetch: async () => new Response(stream, { status: 200 }),
      timeoutMs: 20,
      maxRetries: 0,
    });
    const error = await client.getObjects().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
  });

  test("honours a caller AbortController immediately", async () => {
    const server = startServer(() => ({ status: 200, body: "{}", delayMs: 5_000 }));
    const controller = new AbortController();
    const client = new OrchidClient({ baseUrl: server.base, timeoutMs: 5_000, maxRetries: 2 });
    const pending = client.getPing({ signal: controller.signal });
    setTimeout(() => controller.abort(), 10);
    const error = await pending.catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.name).toBe("AbortError");
    }
    expect(countPath(server.requests, "/ping")).toBe(1);
  });

  test("rejects immediately when the caller signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    const client = new OrchidClient({ fetch: async () => new Response("{}"), maxRetries: 0 });
    const error = await client.getPing({ signal: controller.signal }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.name).toBe("AbortError");
    }
  });
});
