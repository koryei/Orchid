import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { jsonResponse, startChaosServer, type ChaosServer } from "./chaos-server";

const LIVE_TOKEN = "live-token";
const EXPIRED_TOKEN = "expired-token";

interface KeyState {
  current: string;
  refreshes: number;
  failures: number;
  refreshDelayMs: number;
}

function acceptAny(request: { search: URLSearchParams }, state: KeyState): boolean {
  return (request.search.get("key") ?? "") === state.current;
}

function expiringServer(state: KeyState): ChaosServer {
  return startChaosServer({
    plan: (request) => {
      if (acceptAny(request, state)) {
        return jsonResponse({ status: "OK" });
      }
      return jsonResponse({ message: "expired token" }, 401);
    },
  });
}

function refreshFactory(state: KeyState): () => Promise<string> {
  return async () => {
    state.refreshes += 1;
    await new Promise((resolve) => setTimeout(resolve, state.refreshDelayMs));
    if (state.failures > 0) {
      state.failures -= 1;
      throw new Error("refresh endpoint unavailable");
    }
    state.current = LIVE_TOKEN;
    return state.current;
  };
}

const envelope = { code: 200, status: "OK", text: "OK", version: 3, data: {} };

describe("chaos: concurrent OAuth refresh races", () => {
  let server: ChaosServer;
  let state: KeyState;

  beforeAll(() => {
    state = { current: LIVE_TOKEN, refreshes: 0, failures: 0, refreshDelayMs: 5 };
    server = expiringServer(state);
  });

  afterAll(async () => {
    await server.close();
  });

  function freshState(): void {
    state.current = LIVE_TOKEN;
    state.refreshes = 0;
    state.failures = 0;
  }

  function raceClient(): OrchidClient {
    return new OrchidClient({
      baseUrl: server.url,
      fetch: server.fetch,
      apiKey: EXPIRED_TOKEN,
      maxRetries: 1,
      refreshApiKey: refreshFactory(state),
    });
  }

  test("concurrent 401s collapse into exactly one refresh", async () => {
    freshState();
    const client = raceClient();
    const results = await Promise.all([
      client.getStatistics({ dialect: "otp" }),
      client.getMetadata({ dialect: "otp" }),
      client.getReferences({ dialect: "otp" }),
      client.getBicycleRentalStations({ dialect: "otp" }),
      client.search({ dialect: "otp" }),
    ]);
    expect(state.refreshes).toBe(1);
    expect(results.every((result) => result.status === "OK")).toBe(true);
  });

  test("a second wave of 401s refreshes again exactly once", async () => {
    freshState();
    const client = raceClient();
    await Promise.all([
      client.getStatistics({ dialect: "otp" }),
      client.getMetadata({ dialect: "otp" }),
    ]);
    expect(state.refreshes).toBe(1);
    state.current = "revoked-token";
    await Promise.all([
      client.getStatistics({ dialect: "otp" }),
      client.getMetadata({ dialect: "otp" }),
    ]);
    expect(state.refreshes).toBe(2);
    state.current = LIVE_TOKEN;
  });

  test("the refreshed key is reused by later requests without another refresh", async () => {
    freshState();
    const client = raceClient();
    await client.getStatistics({ dialect: "otp" });
    await client.getMetadata({ dialect: "otp" });
    await client.getReferences({ dialect: "otp" });
    expect(state.refreshes).toBe(1);
  });

  test("a failing refresh rejects every waiter", async () => {
    freshState();
    state.failures = 1;
    const client = raceClient();
    const settled = await Promise.allSettled([
      client.getStatistics({ dialect: "otp" }),
      client.getMetadata({ dialect: "otp" }),
      client.getReferences({ dialect: "otp" }),
    ]);
    expect(settled.every((entry) => entry.status === "rejected")).toBe(true);
    expect(state.refreshes).toBe(1);
    state.failures = 0;
  });

  test("after a failed refresh the next request retries the refresh", async () => {
    freshState();
    state.failures = 1;
    const client = raceClient();
    await client.getStatistics({ dialect: "otp" }).catch(() => undefined);
    expect(state.refreshes).toBe(1);
    state.failures = 0;
    const result = await client.getStatistics({ dialect: "otp" });
    expect(result.status).toBe("OK");
    expect(state.refreshes).toBe(2);
  });

  test("a client without a refresher rejects the 401 without looping", async () => {
    freshState();
    const client = new OrchidClient({
      baseUrl: server.url,
      fetch: server.fetch,
      apiKey: "stale-key",
      maxRetries: 1,
    });
    const error = await client.getStatistics({ dialect: "otp" }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(state.refreshes).toBe(0);
  });

  test("401 followed by 429 retries both the refresh and the backoff", async () => {
    freshState();
    let rateLimited = false;
    server.plan.current = (request) => {
      if (!acceptAny(request, state)) {
        return jsonResponse({ message: "expired token" }, 401);
      }
      if (!rateLimited) {
        rateLimited = true;
        return jsonResponse({ message: "slow down" }, 429, { "Retry-After": "0" });
      }
      return jsonResponse(envelope);
    };
    const client = new OrchidClient({
      baseUrl: server.url,
      fetch: server.fetch,
      apiKey: EXPIRED_TOKEN,
      baseDelayMs: 1,
      maxRetries: 2,
      refreshApiKey: refreshFactory(state),
    });
    const result = await client.getStatistics({ dialect: "otp" });
    expect(result.status).toBe("OK");
    expect(state.refreshes).toBe(1);
    server.plan.current = (request) =>
      acceptAny(request, state)
        ? jsonResponse({ status: "OK" })
        : jsonResponse({ message: "expired token" }, 401);
  });

  test("MCP tools share the same single-flight refresh", async () => {
    freshState();
    const mcp = createMcpServer(raceClient());
    const results = await Promise.all([
      mcp.callTool("get_statistics", { dialect: "otp" }),
      mcp.callTool("get_metadata", { dialect: "otp" }),
      mcp.callTool("get_references", { dialect: "otp" }),
    ]);
    expect(state.refreshes).toBe(1);
    expect(results.every((result) => result.isError === undefined)).toBe(true);
  });

  test("every request retries with the rotated key after the race", async () => {
    freshState();
    const keys: string[] = [];
    const inner = server.fetch;
    const recordingFetch: FetchLike = async (input, init) => {
      keys.push(new URL(String(input)).searchParams.get("key") ?? "");
      return inner(input, init);
    };
    const client = new OrchidClient({
      baseUrl: server.url,
      fetch: recordingFetch,
      apiKey: EXPIRED_TOKEN,
      maxRetries: 1,
      refreshApiKey: refreshFactory(state),
    });
    await Promise.all([
      client.getStatistics({ dialect: "otp" }),
      client.getMetadata({ dialect: "otp" }),
      client.getReferences({ dialect: "otp" }),
    ]);
    expect(keys.filter((key) => key === EXPIRED_TOKEN)).toHaveLength(3);
    expect(keys.filter((key) => key === LIVE_TOKEN)).toHaveLength(3);
  });
});

describe("chaos: token leakage under retries", () => {
  test("the rotated key never appears in error text", async () => {
    const secret = "rotating-secret-token";
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      return jsonResponse({ message: `denied for ${secret}` }, 403);
    };
    const client = new OrchidClient({
      fetch: fetchImpl,
      apiKey: secret,
      maxRetries: 1,
      refreshApiKey: async () => `${secret}-rotated`,
    });
    const error = await client.getStatistics({ dialect: "otp" }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(secret);
    }
    expect(calls).toBe(1);
  });

  test("a 401 without a refresher keeps the original key in the URL", async () => {
    const seen: string[] = [];
    const fetchImpl: FetchLike = async (input) => {
      seen.push(new URL(String(input)).searchParams.get("key") ?? "");
      return jsonResponse({ message: "expired" }, 401);
    };
    const client = new OrchidClient({ fetch: fetchImpl, apiKey: "only-key", maxRetries: 2 });
    await client.getStatistics({ dialect: "otp" }).catch(() => undefined);
    expect(seen).toEqual(["only-key"]);
  });
});
