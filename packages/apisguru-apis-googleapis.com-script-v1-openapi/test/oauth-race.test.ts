import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, RefreshError, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

interface OAuthState {
  apiHits: number;
  tokenHits: number;
  validToken: string;
  tokenDelayMs: number;
  tokenFails: boolean;
  apiBehaviour: "ok" | "always-401" | "503-once" | "malformed";
  tokenForms: string[];
  seenTokens: (string | null)[];
  hitsSinceToken: number;
}

interface OAuthMock {
  baseUrl: string;
  tokenUrl: string;
  state: OAuthState;
  reset(): void;
  stop(): void;
}

function createOAuthMock(): OAuthMock {
  const state: OAuthState = {
    apiHits: 0,
    tokenHits: 0,
    validToken: "stale-token",
    tokenDelayMs: 10,
    tokenFails: false,
    apiBehaviour: "ok",
    tokenForms: [],
    seenTokens: [],
    hitsSinceToken: 0,
  };
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    fetch: async (request) => {
      const url = new URL(request.url);
      const body = await request.text();
      if (url.pathname === "/token") {
        state.tokenHits += 1;
        state.tokenForms.push(body);
        state.hitsSinceToken = 0;
        await new Promise((resolve) => setTimeout(resolve, state.tokenDelayMs));
        if (state.tokenFails) {
          return new Response(JSON.stringify({ error: "invalid_grant" }), { status: 400 });
        }
        state.validToken = `fresh-token-${state.tokenHits}`;
        return new Response(JSON.stringify({ access_token: state.validToken, expires_in: 3600 }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      state.apiHits += 1;
      state.hitsSinceToken += 1;
      const authorization = request.headers.get("Authorization");
      state.seenTokens.push(authorization);
      if (state.apiBehaviour === "always-401" || authorization !== `Bearer ${state.validToken}`) {
        return new Response(JSON.stringify({ error: { code: 401 } }), { status: 401 });
      }
      if (state.apiBehaviour === "503-once" && state.hitsSinceToken === 1) {
        return new Response("", { status: 503 });
      }
      if (state.apiBehaviour === "malformed") {
        return new Response("{oops", { status: 200 });
      }
      return new Response(JSON.stringify({ scriptId: "s", title: "ok" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  });
  const baseUrl = `http://127.0.0.1:${server.port}`;
  return {
    baseUrl,
    tokenUrl: `${baseUrl}/token`,
    state,
    reset() {
      state.apiHits = 0;
      state.tokenHits = 0;
      state.validToken = "stale-token";
      state.tokenDelayMs = 10;
      state.tokenFails = false;
      state.apiBehaviour = "ok";
      state.tokenForms = [];
      state.seenTokens = [];
      state.hitsSinceToken = 0;
    },
    stop() {
      server.stop(true);
    },
  };
}

const mock = createOAuthMock();

afterAll(() => {
  mock.stop();
});

beforeEach(() => {
  mock.reset();
});

function oauthClient(overrides: { maxRetries?: number; accessToken?: string } = {}): OrchidClient {
  return new OrchidClient({
    baseUrl: mock.baseUrl,
    tokenUrl: mock.tokenUrl,
    clientId: "client-id",
    clientSecret: "client-secret",
    accessToken: "expired-token",
    baseDelayMs: 2,
    maxRetries: 2,
    ...overrides,
  });
}

describe("chaos: OAuth refresh", () => {
  test("a 401 refreshes the token once and retries with it", async () => {
    const result = await oauthClient().getProject({ scriptId: "s" });
    expect(result.scriptId).toBe("s");
    expect(mock.state.tokenHits).toBe(1);
    expect(mock.state.apiHits).toBe(2);
    expect(mock.state.seenTokens).toEqual(["Bearer expired-token", "Bearer fresh-token-1"]);
  });

  test("the token endpoint receives the refresh grant with client credentials", async () => {
    await oauthClient().getProject({ scriptId: "s" });
    const form = new URLSearchParams(mock.state.tokenForms[0] ?? "");
    expect(form.get("grant_type")).toBe("refresh_token");
    expect(form.get("client_id")).toBe("client-id");
    expect(form.get("client_secret")).toBe("client-secret");
  });

  test("five concurrent 401s share exactly one in-flight refresh", async () => {
    mock.state.tokenDelayMs = 25;
    const client = oauthClient();
    const results = await Promise.all([
      client.getProject({ scriptId: "a" }),
      client.getProject({ scriptId: "b" }),
      client.getProject({ scriptId: "c" }),
      client.getProject({ scriptId: "d" }),
      client.getProject({ scriptId: "e" }),
    ]);
    expect(results.map((entry) => entry.scriptId)).toEqual(["s", "s", "s", "s", "s"]);
    expect(mock.state.tokenHits).toBe(1);
  });

  test("the refreshed token is reused by later requests without another refresh", async () => {
    const client = oauthClient();
    await client.getProject({ scriptId: "s" });
    await client.getProject({ scriptId: "s" });
    await client.getProject({ scriptId: "s" });
    expect(mock.state.tokenHits).toBe(1);
    expect(mock.state.apiHits).toBe(4);
  });

  test("a request refreshes at most once even when the retry is also 401", async () => {
    mock.state.apiBehaviour = "always-401";
    const error = await oauthClient({ maxRetries: 2 }).getProject({ scriptId: "s" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
    }
    expect(mock.state.tokenHits).toBe(1);
    expect(mock.state.apiHits).toBe(2);
  });

  test("a failed refresh rejects every concurrent waiter and can be retried later", async () => {
    mock.state.tokenFails = true;
    const client = oauthClient();
    const failures = await Promise.all([
      client.getProject({ scriptId: "a" }).catch((err: unknown) => err),
      client.getProject({ scriptId: "b" }).catch((err: unknown) => err),
      client.getProject({ scriptId: "c" }).catch((err: unknown) => err),
    ]);
    expect(mock.state.tokenHits).toBe(1);
    for (const failure of failures) {
      expect(failure instanceof RefreshError).toBe(true);
      expect((failure as Error).message).toBe("OAuth refresh failed");
    }
    mock.state.tokenFails = false;
    const recovered = await client.getProject({ scriptId: "d" });
    expect(recovered.scriptId).toBe("s");
    expect(mock.state.tokenHits).toBe(2);
  });

  test("a refresh hook that throws surfaces its failure and is single-flighted", async () => {
    let hookCalls = 0;
    const fetchImpl: FetchLike = async (_input, init) => {
      const authorization = new Headers(init?.headers).get("Authorization");
      if (authorization === "Bearer hook-token") {
        return new Response(JSON.stringify({ scriptId: "hooked" }), { status: 200 });
      }
      return new Response("{}", { status: 401 });
    };
    const client = new OrchidClient({
      fetch: fetchImpl,
      accessToken: "expired",
      maxRetries: 1,
      baseDelayMs: 1,
      refreshAccessToken: async () => {
        hookCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        if (hookCalls === 1) {
          throw new Error("refresh endpoint down");
        }
        return { access_token: "hook-token" };
      },
    });
    const first = await Promise.all([
      client.getProject({ scriptId: "a" }).catch((err: unknown) => err),
      client.getProject({ scriptId: "b" }).catch((err: unknown) => err),
    ]);
    expect(hookCalls).toBe(1);
    for (const failure of first) {
      expect(failure instanceof RefreshError).toBe(true);
      expect((failure as Error).message).toBe("refresh endpoint down");
    }
    const recovered = await client.getProject({ scriptId: "c" });
    expect(recovered.scriptId).toBe("hooked");
    expect(hookCalls).toBe(2);
  });

  test("a 503 retry is handled before any refresh happens", async () => {
    mock.state.validToken = "expired-token";
    mock.state.apiBehaviour = "503-once";
    const result = await oauthClient({ maxRetries: 3 }).getProject({ scriptId: "s" });
    expect(result.scriptId).toBe("s");
    expect(mock.state.tokenHits).toBe(0);
    expect(mock.state.apiHits).toBe(2);
  });

  test("the stale token never appears in the surfaced error message", async () => {
    mock.state.apiBehaviour = "always-401";
    const error = await oauthClient({ maxRetries: 0 }).getProject({ scriptId: "s" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain("expired-token");
      expect(error.message).toBe("HTTP 401 for GET /v1/projects/{scriptId}");
    }
  });
});

describe("chaos: MCP server under upstream failure", () => {
  test("an MCP tool call retries a transient 503 and returns the payload", async () => {
    mock.state.apiBehaviour = "503-once";
    const server = createMcpServer(oauthClient({ maxRetries: 3 }));
    const result = await server.callTool("script_projects_get", { scriptId: "s" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("\"scriptId\":\"s\"");
  });

  test("an MCP tool call over malformed JSON reports an error result instead of throwing", async () => {
    mock.state.apiBehaviour = "malformed";
    const server = createMcpServer(oauthClient({ maxRetries: 0 }));
    const result = await server.callTool("script_projects_get", { scriptId: "s" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });

  test("an MCP tool call over a persistent 401 reports the status prefix", async () => {
    mock.state.apiBehaviour = "always-401";
    const server = createMcpServer(oauthClient({ maxRetries: 0 }));
    const result = await server.callTool("script_projects_get", { scriptId: "s" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("401: HTTP 401")).toBe(true);
  });
});
