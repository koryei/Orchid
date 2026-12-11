import { afterAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

interface ServerState {
  heartbeatHits: number;
  certsHits: number;
  sessionHits: number;
  malformedHits: number;
}

const state: ServerState = { heartbeatHits: 0, certsHits: 0, sessionHits: 0, malformedHits: 0 };

const server = Bun.serve({
  port: 0,
  fetch(request) {
    const path = new URL(request.url).pathname;
    if (path.endsWith("/heartbeat")) {
      state.heartbeatHits += 1;
      if (state.heartbeatHits === 1) {
        return new Response(JSON.stringify({ error: { message: "slow down" } }), {
          status: 429,
          headers: { "Retry-After": "0", "Content-Type": "application/json" },
        });
      }
      if (state.heartbeatHits === 2) {
        return new Response(JSON.stringify({ error: { message: "unavailable" } }), { status: 503 });
      }
      return new Response(JSON.stringify({ status: "UP", timestamp: "2024-01-01T00:00:00.000Z" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (path.endsWith("/certs")) {
      state.certsHits += 1;
      if (state.certsHits === 1) {
        return new Response("{truncated", { status: 200 });
      }
      if (state.certsHits === 2) {
        return new Response(null, { status: 204 });
      }
      return new Response(JSON.stringify({ keys: [{ kty: "RSA", kid: "k-1" }] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (path.endsWith("/sessions")) {
      state.sessionHits += 1;
      return new Response(
        JSON.stringify({ accessToken: `token-${state.sessionHits}`, tokenType: "bearer", expiresIn: 1800 }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
    if (path.endsWith("/hi-services/hang-me")) {
      return new Promise<Response>(() => {
        // never settles: the client must abort this request
      });
    }
    if (path.endsWith("/hi-services/broken-json")) {
      state.malformedHits += 1;
      return new Response('{"id": "svc", "active": ', { status: 200 });
    }
    return new Response(JSON.stringify({ error: { message: "not found" } }), { status: 404 });
  },
});

const baseUrl = `http://127.0.0.1:${server.port}/gateway`;

afterAll(() => {
  server.stop(true);
});

describe("chaos: live stateful mock server", () => {
  test("rides a 429 then a 503 then a 200 from the same endpoint", async () => {
    const client = new OrchidClient({ baseUrl, maxRetries: 2, baseDelayMs: 1 });
    const heartbeat = await client.getHeartbeat();
    expect(heartbeat.status).toBe("UP");
    expect(state.heartbeatHits).toBe(3);
  });

  test("retries a truncated JSON body and then hits an empty 204", async () => {
    const client = new OrchidClient({ baseUrl, maxRetries: 0 });
    await expect(client.getCerts()).rejects.toThrow("Malformed JSON response");
    await expect(client.getCerts()).resolves.toBeUndefined();
    await expect(client.getCerts()).resolves.toEqual({ keys: [{ kty: "RSA", kid: "k-1" }] });
    expect(state.certsHits).toBe(3);
  });

  test("aborts a hanging endpoint through the per-attempt timeout", async () => {
    const client = new OrchidClient({ baseUrl, timeoutMs: 20, maxRetries: 0 });
    await expect(client.getServiceProfile("hang-me")).rejects.toThrow("aborted");
  });

  test("surfaces a 404 as an ApiError against the live server", async () => {
    const client = new OrchidClient({ baseUrl, maxRetries: 0 });
    const error = await client.fetchConsent({ consentId: "missing" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
    }
  });

  test("concurrent session refreshes collapse into one request against the live server", async () => {
    const before = state.sessionHits;
    const client = new OrchidClient({ baseUrl, maxRetries: 0 });
    const results = await Promise.all([
      client.refreshSession("refresh-live", "cm", "secret"),
      client.refreshSession("refresh-live", "cm", "secret"),
      client.refreshSession("refresh-live", "cm", "secret"),
    ]);
    expect(state.sessionHits - before).toBe(1);
    const tokens = new Set(results.map((entry) => entry.accessToken));
    expect(tokens.size).toBe(1);
  });

  test("MCP tool calls survive the live server's malformed JSON", async () => {
    const client = new OrchidClient({ baseUrl, maxRetries: 0 });
    const server2 = createMcpServer(client);
    const result = await server2.callTool("get_service_profile", { serviceId: "broken-json" });
    expect(result.isError).toBe(true);
    expect(state.malformedHits).toBe(1);
  });

  test("path parameters are encoded before reaching the live server", async () => {
    const client = new OrchidClient({ baseUrl, maxRetries: 0 });
    const error = await client.getServiceProfile("svc with space").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
    }
  });

  test("a caller abort cancels an in-flight live request", async () => {
    const controller = new AbortController();
    const client = new OrchidClient({ baseUrl, timeoutMs: 10_000, maxRetries: 0 });
    const pending = client.getServiceProfile("hang-me", { signal: controller.signal });
    setTimeout(() => controller.abort(), 10);
    await expect(pending).rejects.toThrow("aborted");
  });
});

describe("chaos: live server wiring", () => {
  test("the mock server is reachable through the SDK base URL", async () => {
    const fetchImpl: FetchLike = (input, init) => fetch(input, init);
    const client = new OrchidClient({ baseUrl, fetch: fetchImpl, maxRetries: 0 });
    const profile = await client.getServiceProfile("unknown").catch((err: unknown) => err);
    expect(profile instanceof ApiError).toBe(true);
  });
});
