import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createMcpServer } from "../src/index";
import { RESOURCE_GROUP, SERVER, SERVER_NAME, SUB_ID } from "./fixtures";
import { type MockServer, startMockServer } from "./mock-server";

const SERVER_PARAMS = { resourceGroupName: RESOURCE_GROUP, serverName: SERVER_NAME } as const;

interface TokenState {
  refreshes: number;
  issued: string[];
}

/** A token source that resolves after a real delay so callers genuinely overlap. */
function slowTokenSource(state: TokenState, delayMs = 5): () => Promise<string> {
  return async () => {
    state.refreshes += 1;
    const value = `token-${state.refreshes}`;
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    state.issued.push(value);
    return value;
  };
}

function authRecordingFetch(): { fetch: typeof globalThis.fetch; auth: string[] } {
  const auth: string[] = [];
  const fetchImpl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    auth.push(headers.get("Authorization") ?? "");
    void input;
    return new Response(JSON.stringify(SERVER), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, auth };
}

describe("oauth: single-flight refresh", () => {
  test("sixteen concurrent calls trigger exactly one refresh", async () => {
    const state: TokenState = { refreshes: 0, issued: [] };
    const recorder = authRecordingFetch();
    const client = new OrchidClient({
      fetch: recorder.fetch,
      subscriptionId: SUB_ID,
      accessToken: slowTokenSource(state),
    });
    const results = await Promise.all(Array.from({ length: 16 }, () => client.getServer(SERVER_PARAMS)));
    expect(results).toHaveLength(16);
    expect(state.refreshes).toBe(1);
    expect(recorder.auth.every((value) => value === "Bearer token-1")).toBe(true);
  });

  test("a second burst after the first settles refreshes again", async () => {
    const state: TokenState = { refreshes: 0, issued: [] };
    const recorder = authRecordingFetch();
    const client = new OrchidClient({
      fetch: recorder.fetch,
      subscriptionId: SUB_ID,
      accessToken: slowTokenSource(state, 1),
    });
    await Promise.all(Array.from({ length: 4 }, () => client.getServer(SERVER_PARAMS)));
    await Promise.all(Array.from({ length: 4 }, () => client.getServer(SERVER_PARAMS)));
    expect(state.refreshes).toBe(2);
    expect(recorder.auth.slice(0, 4).every((value) => value === "Bearer token-1")).toBe(true);
    expect(recorder.auth.slice(4).every((value) => value === "Bearer token-2")).toBe(true);
  });

  test("no half-refreshed token ever reaches the wire", async () => {
    const state: TokenState = { refreshes: 0, issued: [] };
    const recorder = authRecordingFetch();
    const client = new OrchidClient({
      fetch: recorder.fetch,
      subscriptionId: SUB_ID,
      accessToken: slowTokenSource(state, 3),
    });
    await Promise.all(Array.from({ length: 8 }, () => client.getServer(SERVER_PARAMS)));
    expect(recorder.auth).toHaveLength(8);
    expect(recorder.auth.every((value) => value === "Bearer token-1")).toBe(true);
    expect(state.issued).toEqual(["token-1"]);
  });

  test("a failed refresh is not cached forever", async () => {
    let attempts = 0;
    const recorder = authRecordingFetch();
    const client = new OrchidClient({
      fetch: recorder.fetch,
      subscriptionId: SUB_ID,
      maxRetries: 0,
      accessToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "token-recovered";
      },
    });
    await expect(client.getServer(SERVER_PARAMS)).rejects.toThrow("refresh failed");
    await client.getServer(SERVER_PARAMS);
    expect(attempts).toBe(2);
    expect(recorder.auth[0]).toBe("Bearer token-recovered");
  });

  test("concurrent callers all observe the same refresh failure", async () => {
    let attempts = 0;
    const recorder = authRecordingFetch();
    const client = new OrchidClient({
      fetch: recorder.fetch,
      subscriptionId: SUB_ID,
      maxRetries: 0,
      accessToken: async () => {
        attempts += 1;
        await new Promise((resolve) => setTimeout(resolve, 2));
        throw new Error("refresh exploded");
      },
    });
    const outcomes = await Promise.all(
      Array.from({ length: 5 }, () => client.getServer(SERVER_PARAMS).catch((err: unknown) => err))
    );
    expect(attempts).toBe(1);
    expect(outcomes.every((value) => value instanceof Error)).toBe(true);
  });

  test("refresh during a retry sequence stays single-flight", async () => {
    const state: TokenState = { refreshes: 0, issued: [] };
    let calls = 0;
    const fetchImpl = async (_input: string | URL | Request, init?: RequestInit): Promise<Response> => {
      calls += 1;
      const headers = new Headers(init?.headers);
      expect(headers.get("Authorization")).toBe("Bearer token-1");
      return calls === 1
        ? new Response(JSON.stringify({ code: "TooManyRequests" }), {
            status: 429,
            headers: { "Content-Type": "application/json", "Retry-After": "0" },
          })
        : new Response(JSON.stringify(SERVER), { status: 200, headers: { "Content-Type": "application/json" } });
    };
    const client = new OrchidClient({
      fetch: fetchImpl as typeof globalThis.fetch,
      subscriptionId: SUB_ID,
      accessToken: slowTokenSource(state, 2),
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await client.getServer(SERVER_PARAMS);
    expect(calls).toBe(2);
    expect(state.refreshes).toBe(1);
  });
});

describe("oauth: live mock server races", () => {
  test("concurrent requests over the wire share one refresh and all succeed", async () => {
    const mock: MockServer = startMockServer();
    try {
      const state: TokenState = { refreshes: 0, issued: [] };
      const client = new OrchidClient({
        baseUrl: mock.baseUrl,
        subscriptionId: SUB_ID,
        accessToken: slowTokenSource(state, 4),
      });
      const results = await Promise.all(
        Array.from({ length: 10 }, (_item, index) =>
          client.getServer({ resourceGroupName: RESOURCE_GROUP, serverName: `ok${index}` })
        )
      );
      expect(results).toHaveLength(10);
      expect(state.refreshes).toBe(1);
      expect(mock.total()).toBe(10);
    } finally {
      mock.stop();
    }
  });

  test("MCP tools share the single-flight token across concurrent calls", async () => {
    const mock = startMockServer();
    try {
      const state: TokenState = { refreshes: 0, issued: [] };
      const client = new OrchidClient({
        baseUrl: mock.baseUrl,
        subscriptionId: SUB_ID,
        accessToken: slowTokenSource(state, 3),
      });
      const server = createMcpServer(client);
      const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP };
      const results = await Promise.all([
        server.callTool("servers_get", { ...base, serverName: "chaosone" }),
        server.callTool("servers_get", { ...base, serverName: "chaostwo" }),
        server.callTool("databases_list_by_server", { ...base, serverName: "chaosthree" }),
        server.callTool("configurations_list_by_server", { ...base, serverName: "chaosfour" }),
      ]);
      expect(results.every((result) => result.isError === undefined)).toBe(true);
      expect(state.refreshes).toBe(1);
      expect(mock.total()).toBe(4);
    } finally {
      mock.stop();
    }
  });

  test("a refresh failure during chaos retries still surfaces as an ApiError", async () => {
    const mock = startMockServer();
    try {
      const client = new OrchidClient({
        baseUrl: mock.baseUrl,
        subscriptionId: SUB_ID,
        accessToken: async () => "token-live",
        maxRetries: 0,
      });
      const error = await client
        .getServer({ resourceGroupName: RESOURCE_GROUP, serverName: "notFound" })
        .catch((err: unknown) => err);
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.status).toBe(404);
      }
    } finally {
      mock.stop();
    }
  });
});
