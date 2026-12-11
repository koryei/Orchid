import { describe, expect, test } from "bun:test";
import { CodeCatalystClient, type JsonObject } from "../src/client";
import { callTool } from "../src/mcp";
import { chaosServer, delay, jsonResponse, rateLimited, textResponse } from "./chaos-server";

interface TokenServer {
  readonly baseUrl: string;
  readonly issued: string[];
  readonly hits: number[];
}

/** OAuth token endpoint that rotates the token on every successful refresh. */
function tokenServer(options: { failFirst?: number; latencyMs?: number } = {}): TokenServer {
  const issued: string[] = [];
  const hits: number[] = [];
  const failFirst = options.failFirst ?? 0;
  const latencyMs = options.latencyMs ?? 5;
  const server = chaosServer(async (request, sequence) => {
    hits.push(sequence);
    if (hits.length <= failFirst) {
      return textResponse("temporarily unavailable", 503, "text/plain");
    }
    await delay(latencyMs);
    const token = `access-${issued.length + 1}`;
    issued.push(token);
    return jsonResponse({ access_token: token, token_type: "Bearer", expires_in: 3600 });
  });
  return { baseUrl: server.baseUrl, issued, hits };
}

/** Exchanges a refresh token for an access token via the mock OAuth server. */
function oauthProvider(endpoint: string): () => Promise<string> {
  return async (): Promise<string> => {
    const response = await fetch(`${endpoint}/oauth2/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: "grant_type=refresh_token&refresh_token=r1",
    });
    if (!response.ok) {
      throw new Error(`token endpoint failed with ${response.status}`);
    }
    const payload = (await response.json()) as { access_token: string };
    return payload.access_token;
  };
}

const SPACE = "my-space";

describe("oauth: single-flight refresh races", () => {
  test("ten concurrent requests share exactly one refresh", async () => {
    const tokens = tokenServer();
    const api = chaosServer(() => jsonResponse({ identity: "user-1" }));
    const client = new CodeCatalystClient({
      baseUrl: api.baseUrl,
      tokenProvider: oauthProvider(tokens.baseUrl),
    });

    await Promise.all(Array.from({ length: 10 }, () => client.verifySession()));

    expect(tokens.issued).toHaveLength(1);
    expect(api.requests).toHaveLength(10);
    for (const request of api.requests) {
      expect(request.authorization).toBe("Bearer access-1");
    }
  });

  test("a slow refresh still coalesces every waiter", async () => {
    const tokens = tokenServer({ latencyMs: 30 });
    const api = chaosServer(() => jsonResponse({ name: SPACE }));
    const client = new CodeCatalystClient({
      baseUrl: api.baseUrl,
      tokenProvider: oauthProvider(tokens.baseUrl),
    });

    await Promise.all([
      client.getSpace(SPACE),
      client.getSpace(SPACE),
      client.getSpace(SPACE),
      client.getSpace(SPACE),
    ]);

    expect(tokens.hits).toHaveLength(1);
    expect(tokens.issued).toEqual(["access-1"]);
  });

  test("a failed refresh is not cached and the next call retries", async () => {
    const tokens = tokenServer({ failFirst: 1 });
    const api = chaosServer(() => jsonResponse({ identity: "user-1" }));
    const client = new CodeCatalystClient({
      baseUrl: api.baseUrl,
      tokenProvider: oauthProvider(tokens.baseUrl),
    });

    await expect(client.verifySession()).rejects.toThrow(/token endpoint failed/);
    const res = await client.verifySession();

    expect(res.identity).toBe("user-1");
    expect(tokens.issued).toEqual(["access-1"]);
    expect(tokens.hits).toHaveLength(2);
  });

  test("a second burst after a completed refresh performs a new refresh", async () => {
    const tokens = tokenServer();
    const api = chaosServer(() => jsonResponse({ identity: "user-1" }));
    const client = new CodeCatalystClient({
      baseUrl: api.baseUrl,
      tokenProvider: oauthProvider(tokens.baseUrl),
    });

    await Promise.all([client.verifySession(), client.verifySession()]);
    await Promise.all([client.verifySession(), client.verifySession()]);

    expect(tokens.issued).toEqual(["access-1", "access-2"]);
    expect(api.requests.map((request) => request.authorization)).toEqual([
      "Bearer access-1",
      "Bearer access-1",
      "Bearer access-2",
      "Bearer access-2",
    ]);
  });

  test("no token is refreshed when the provider is absent", async () => {
    const api = chaosServer(() => jsonResponse({ identity: "user-1" }));
    const client = new CodeCatalystClient({ baseUrl: api.baseUrl });

    await expect(client.getAccessToken()).resolves.toBeUndefined();
    await client.verifySession();
    expect(api.requests[0]?.authorization).toBeNull();
  });

  test("a refresh racing a 429 retry is still performed once", async () => {
    const tokens = tokenServer();
    const api = chaosServer((_request, sequence) =>
      sequence === 1 ? rateLimited("0.01") : jsonResponse({ identity: "user-1" })
    );
    const client = new CodeCatalystClient({
      baseUrl: api.baseUrl,
      maxRetries: 2,
      tokenProvider: oauthProvider(tokens.baseUrl),
    });

    await Promise.all([client.verifySession(), client.verifySession()]);

    expect(tokens.issued).toHaveLength(1);
    expect(api.requests).toHaveLength(3);
    for (const request of api.requests) {
      expect(request.authorization).toBe("Bearer access-1");
    }
  });

  test("the refreshed token never leaks into an error body", async () => {
    const tokens = tokenServer();
    const api = chaosServer(() =>
      jsonResponse({ __type: "AccessDeniedException", token: "access-1" }, 403)
    );
    const client = new CodeCatalystClient({
      baseUrl: api.baseUrl,
      maxRetries: 0,
      tokenProvider: oauthProvider(tokens.baseUrl),
    });

    let caught: unknown;
    try {
      await client.deleteSpace(SPACE);
    } catch (error) {
      caught = error;
    }

    const body = (caught as { body: JsonObject }).body;
    expect(body.token).toBe("[REDACTED]");
    expect(JSON.stringify(caught, Object.getOwnPropertyNames(caught))).not.toContain(
      "Bearer access-1"
    );
  });

  test("MCP dispatch shares the single refresh across parallel tools", async () => {
    const tokens = tokenServer();
    const api = chaosServer(() => jsonResponse({ name: SPACE }));
    const client = new CodeCatalystClient({
      baseUrl: api.baseUrl,
      tokenProvider: oauthProvider(tokens.baseUrl),
    });

    await Promise.all([
      callTool("GetSpace", { name: SPACE }, client),
      callTool("GetSpace", { name: SPACE }, client),
      callTool("GetSpace", { name: SPACE }, client),
    ]);

    expect(tokens.issued).toHaveLength(1);
    expect(api.requests).toHaveLength(3);
  });
});
