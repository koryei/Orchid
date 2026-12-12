import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, MariaDBClient } from "../src/client";
import { createMcpServer } from "../src/mcp";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "testrg";
const SERVER = "mariadbtestsvc1";

/** Behaviour of the stateful mock for the next request. */
type Mode = "flaky-429" | "outage-503" | "malformed" | "empty-204" | "ok";

interface MockState {
  mode: Mode;
  hits: number;
  lastRetryAfter: string | null;
  lastPath: string | null;
  lastMethod: string | null;
}

const state: MockState = {
  mode: "ok",
  hits: 0,
  lastRetryAfter: null,
  lastPath: null,
  lastMethod: null,
};

let server: ReturnType<typeof Bun.serve> | null = null;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url);
      state.hits += 1;
      state.lastPath = url.pathname;
      state.lastMethod = request.method;
      if (state.mode === "flaky-429" && state.hits === 1) {
        state.lastRetryAfter = "0";
        return new Response(JSON.stringify({ message: "slow down" }), {
          status: 429,
          headers: { "Content-Type": "application/json", "Retry-After": "0" },
        });
      }
      if (state.mode === "outage-503" && state.hits <= 2) {
        return new Response(JSON.stringify({ message: "unavailable" }), {
          status: 503,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (state.mode === "malformed") {
        return new Response("{broken", {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (state.mode === "empty-204") {
        return new Response(null, { status: 204 });
      }
      return new Response(JSON.stringify({ value: [{ name: SERVER, hits: state.hits }] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  });
  baseUrl = `http://localhost:${server.port}`;
});

afterAll(() => {
  server?.stop(true);
  server = null;
});

function reset(mode: Mode): void {
  state.mode = mode;
  state.hits = 0;
  state.lastRetryAfter = null;
  state.lastPath = null;
  state.lastMethod = null;
}

function client(overrides: { maxRetries?: number; baseDelayMs?: number } = {}): MariaDBClient {
  return new MariaDBClient({
    baseUrl,
    token: "local-token",
    maxRetries: overrides.maxRetries ?? 2,
    baseDelayMs: overrides.baseDelayMs ?? 1,
  });
}

describe("chaos: stateful mock HTTP server", () => {
  test("recovers from a 429 with Retry-After on the real transport", async () => {
    reset("flaky-429");
    const result = await client().listServers(SUBSCRIPTION);
    expect(state.hits).toBe(2);
    expect(state.lastRetryAfter).toBe("0");
    expect(result.value?.[0]?.name).toBe(SERVER);
  });

  test("recovers from a two-request 503 outage", async () => {
    reset("outage-503");
    const result = await client({ maxRetries: 2 }).listOperations();
    expect(state.hits).toBe(3);
    expect(result.value?.[0]?.name).toBe(SERVER);
  });

  test("an exhausted outage surfaces ApiError with the upstream status", async () => {
    reset("outage-503");
    const error = await client({ maxRetries: 1 }).listOperations().catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "unavailable" });
    }
    expect(state.hits).toBe(2);
  });

  test("malformed JSON from the mock server is rejected", async () => {
    reset("malformed");
    await expect(client().listServers(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");
    expect(state.hits).toBe(1);
  });

  test("empty 204 from the mock server resolves to undefined", async () => {
    reset("empty-204");
    await expect(
      client().deleteServer(SUBSCRIPTION, RESOURCE_GROUP, SERVER)
    ).resolves.toBeUndefined();
    expect(state.lastMethod).toBe("DELETE");
    expect(state.lastPath).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.DBforMariaDB/servers/${SERVER}`
    );
  });

  test("MCP dispatch over the mock server returns tool text", async () => {
    reset("ok");
    const mcp = createMcpServer(client());
    const result = await mcp.callTool("servers_list", { subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    const payload = JSON.parse(result.content[0]?.text ?? "{}") as { value?: { name?: string }[] };
    expect(payload.value?.[0]?.name).toBe(SERVER);
  });

  test("MCP dispatch maps a 503 exhaustion to an isError result", async () => {
    reset("outage-503");
    const mcp = createMcpServer(client({ maxRetries: 0 }));
    const result = await mcp.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });
});
