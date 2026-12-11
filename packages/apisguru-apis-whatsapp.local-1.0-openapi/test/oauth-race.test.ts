import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { WhatsAppApiError, WhatsAppClient } from "../src/client";
import { callMcpTool } from "../src/mcp";
import { startMockServer } from "./support/mock-server";

const mock = startMockServer();

interface TokenHarness {
  client: WhatsAppClient;
  refreshes: () => number;
}

/**
 * Builds a client whose bearer token is obtained by logging in against the
 * mock server, so a refresh is observable as a `POST /users/login` request.
 */
function tokenClient(extra: Record<string, unknown> = {}): TokenHarness {
  let refreshes = 0;
  const login = new WhatsAppClient({ baseUrl: mock.baseUrl, maxRetries: 0 });
  const client = new WhatsAppClient({
    baseUrl: mock.baseUrl,
    maxRetries: 0,
    baseDelayMs: 5,
    timeoutMs: 2000,
    ...extra,
    getToken: async () => {
      refreshes += 1;
      const res = await login.loginUser();
      return typeof res.token === "string" ? res.token : undefined;
    },
  });
  return { client, refreshes: () => refreshes };
}

beforeEach(() => {
  mock.reset();
});

afterAll(() => {
  mock.stop();
});

describe("OAuth: single-flight refresh", () => {
  test("collapses six concurrent requests into one login", async () => {
    const { client, refreshes } = tokenClient();
    const results = await Promise.all(Array.from({ length: 6 }, () => client.getSupportInfo()));
    expect(results).toHaveLength(6);
    expect(refreshes()).toBe(1);
    expect(mock.state.tokenRequests).toBe(1);
  });

  test("every concurrent request carries the same bearer token", async () => {
    const { client } = tokenClient();
    await Promise.all([client.checkHealth(), client.getAllGroups(), client.getMetrics()]);
    const authz = mock.state.authorizations.filter((value) => value.startsWith("Bearer "));
    expect(authz.length).toBeGreaterThanOrEqual(3);
    expect(new Set(authz)).toEqual(new Set(["Bearer token-1"]));
  });

  test("concurrent requests all wait for the in-flight refresh", async () => {
    const { client, refreshes } = tokenClient();
    const started = Date.now();
    await Promise.all([client.getSupportInfo(), client.getSupportInfo(), client.getSupportInfo()]);
    expect(refreshes()).toBe(1);
    expect(mock.state.tokenRequests).toBe(1);
    expect(Date.now() - started).toBeGreaterThanOrEqual(1);
  });

  test("sequential requests refresh again after the batch settles", async () => {
    const { client, refreshes } = tokenClient();
    await client.getSupportInfo();
    await client.getSupportInfo();
    expect(refreshes()).toBe(2);
    expect(mock.state.tokenRequests).toBe(2);
  });

  test("a rotated token is picked up by the next batch", async () => {
    const { client } = tokenClient();
    await client.getSupportInfo();
    mock.state.tokenValue = "token-2";
    await client.getSupportInfo();
    expect(mock.state.authorizations).toContain("Bearer token-1");
    expect(mock.state.authorizations).toContain("Bearer token-2");
  });

  test("a rejected refresh is not cached and the next request retries it", async () => {
    let fail = true;
    const client = new WhatsAppClient({
      baseUrl: mock.baseUrl,
      maxRetries: 0,
      getToken: () => {
        if (fail) {
          fail = false;
          throw new Error("refresh failed");
        }
        return "token-later";
      },
    });
    const first = await Promise.all([
      client.getSupportInfo().catch(() => "rejected"),
      client.getSupportInfo().catch(() => "rejected"),
    ]);
    expect(first).toEqual(["rejected", "rejected"]);
    await client.getSupportInfo();
    expect(mock.state.authorizations).toContain("Bearer token-later");
  });

  test("a static token never triggers a refresh", async () => {
    let calls = 0;
    const client = new WhatsAppClient({
      baseUrl: mock.baseUrl,
      token: "static",
      maxRetries: 0,
      getToken: () => {
        calls += 1;
        return "dynamic";
      },
    });
    await client.getSupportInfo();
    expect(calls).toBe(0);
    expect(mock.state.authorizations).toEqual(["Bearer static"]);
  });

  test("a token containing CRLF is refused before it becomes a header", async () => {
    const client = new WhatsAppClient({
      baseUrl: mock.baseUrl,
      maxRetries: 0,
      getToken: () => "abc\r\nX-Injected: 1",
    });
    await expect(client.getSupportInfo()).rejects.toThrow("control characters");
    expect(mock.state.hits["GET /support"]).toBeUndefined();
  });
});

describe("OAuth: refresh racing with retries and failures", () => {
  test("a refresh racing a 429 retry still succeeds", async () => {
    mock.state.scripts.set("/support", ["429"]);
    const { client } = tokenClient({ maxRetries: 1 });
    const info = await client.getSupportInfo();
    expect(info).toBeDefined();
    expect(mock.state.hits["GET /support"]).toBe(2);
  });

  test("a refresh racing a 503 retry reuses a valid token per attempt", async () => {
    mock.state.scripts.set("/groups", ["503"]);
    const { client, refreshes } = tokenClient({ maxRetries: 1 });
    const groups = await client.getAllGroups();
    expect(groups).toBeDefined();
    expect(refreshes()).toBeGreaterThanOrEqual(1);
    expect(new Set(mock.state.authorizations)).toEqual(new Set(["Bearer token-1"]));
  });

  test("no token reaches an error message when the login endpoint fails", async () => {
    mock.state.scripts.set("/users/login", ["401"]);
    const { client } = tokenClient();
    const err = await client.getSupportInfo().catch((caught: unknown) => caught);
    expect(err instanceof WhatsAppApiError).toBe(true);
    expect((err as WhatsAppApiError).message).not.toContain("token-1");
    expect(mock.state.hits["GET /support"]).toBeUndefined();
  });

  test("the login MCP tool returns the fresh token", async () => {
    const plain = new WhatsAppClient({ baseUrl: mock.baseUrl, maxRetries: 0 });
    const result = await callMcpTool("login_user", {}, plain);
    expect(result).toEqual({ token: "token-1" });
    expect(mock.state.tokenRequests).toBe(1);
  });

  test("concurrent MCP dispatches share one refresh", async () => {
    const { client, refreshes } = tokenClient();
    await Promise.all([
      callMcpTool("check_health", {}, client),
      callMcpTool("get_support_info", {}, client),
      callMcpTool("get_all_groups", {}, client),
    ]);
    expect(refreshes()).toBe(1);
  });
});
