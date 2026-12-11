import { describe, expect, test } from "bun:test";
import { createClient } from "../../src/client.js";
import {
  OAuthError,
  SingleFlightTokenProvider,
  createOAuthFetch,
  type TokenFetch,
} from "../../src/oauth.js";
import { jsonStep, retryAfter, startChaosServer, type ChaosServer, type Step } from "./mock-server.js";

async function withServer<T>(steps: readonly Step[], run: (server: ChaosServer) => Promise<T>): Promise<T> {
  const server = startChaosServer(steps);
  try {
    return await run(server);
  } finally {
    await server.stop();
  }
}

const TOKEN = { access_token: "tok-1", expires_in: 3600, token_type: "Bearer" };

describe("chaos: OAuth refresh race", () => {
  test("20 concurrent callers trigger exactly one token request", async () => {
    await withServer([{ ...jsonStep(TOKEN), delayMs: 5 }], async (server) => {
      const provider = new SingleFlightTokenProvider({ tokenUrl: `${server.baseUrl}/oauth/token` });
      const tokens = await Promise.all(Array.from({ length: 20 }, () => provider.getToken()));
      expect(new Set(tokens)).toEqual(new Set(["tok-1"]));
      expect(server.requests.length).toBe(1);
      expect(provider.refreshCount).toBe(1);
    });
  });

  test("reuses the cached token until it is invalidated", async () => {
    await withServer([jsonStep(TOKEN), jsonStep({ ...TOKEN, access_token: "tok-2" })], async (server) => {
      const provider = new SingleFlightTokenProvider({ tokenUrl: `${server.baseUrl}/oauth/token` });
      expect(await provider.getToken()).toBe("tok-1");
      expect(await provider.getToken()).toBe("tok-1");
      provider.invalidate("tok-1");
      expect(await provider.getToken()).toBe("tok-2");
      expect(server.requests.length).toBe(2);
    });
  });

  test("a rejected token is replaced by a fresh single-flight refresh", async () => {
    await withServer([jsonStep(TOKEN), jsonStep({ ...TOKEN, access_token: "tok-2" })], async (server) => {
      const provider = new SingleFlightTokenProvider({ tokenUrl: `${server.baseUrl}/oauth/token` });
      const first = await provider.getToken();
      provider.invalidate(first);
      const results = await Promise.all(Array.from({ length: 8 }, () => provider.getToken()));
      expect(results.every((value) => value === "tok-2")).toBe(true);
      expect(server.requests.length).toBe(2);
    });
  });

  test("a failed refresh clears the in-flight slot so the next caller retries", async () => {
    await withServer([{ status: 500, body: "boom" }, jsonStep(TOKEN)], async (server) => {
      const provider = new SingleFlightTokenProvider({
        tokenUrl: `${server.baseUrl}/oauth/token`,
        maxRetries: 0,
      });
      await expect(provider.getToken()).rejects.toBeInstanceOf(OAuthError);
      expect(provider.isRefreshing).toBe(false);
      expect(await provider.getToken()).toBe("tok-1");
    });
  });

  test("retries a 429 token response honouring Retry-After", async () => {
    await withServer(
      [{ status: 429, body: "slow down", headers: retryAfter(0.001) }, jsonStep(TOKEN)],
      async (server) => {
        const provider = new SingleFlightTokenProvider({
          tokenUrl: `${server.baseUrl}/oauth/token`,
          maxRetries: 2,
          baseDelayMs: 1,
        });
        expect(await provider.getToken()).toBe("tok-1");
        expect(server.requests.length).toBe(2);
      }
    );
  });

  test("rejects a token response without access_token", async () => {
    await withServer([jsonStep({ token_type: "Bearer" })], async (server) => {
      const provider = new SingleFlightTokenProvider({ tokenUrl: `${server.baseUrl}/oauth/token` });
      await expect(provider.getToken()).rejects.toBeInstanceOf(OAuthError);
    });
  });

  test("rejects a malformed token response body", async () => {
    await withServer([{ status: 200, body: "{not json" }], async (server) => {
      const provider = new SingleFlightTokenProvider({ tokenUrl: `${server.baseUrl}/oauth/token` });
      await expect(provider.getToken()).rejects.toBeInstanceOf(OAuthError);
    });
  });

  test("the OAuth fetch wrapper retries a 401 exactly once with a new token", async () => {
    await withServer(
      [
        jsonStep(TOKEN),
        { status: 401, body: "" },
        jsonStep({ ...TOKEN, access_token: "tok-2" }),
        jsonStep({ sid: "BU1" }),
      ],
      async (server) => {
        const provider = new SingleFlightTokenProvider({ tokenUrl: `${server.baseUrl}/oauth/token` });
        const fetchImpl = createOAuthFetch(provider, (input, init) => globalThis.fetch(input, init));
        const client = createClient({ baseUrl: server.baseUrl, fetch: fetchImpl, maxRetries: 0 });
        const profile = await client.fetchCustomerProfile("BU1");
        expect(profile.sid).toBe("BU1");
        const apiCalls = server.requests.filter((request) => request.path.startsWith("/v1/"));
        expect(apiCalls.length).toBe(2);
        expect(apiCalls[0]?.headers.get("authorization")).toBe("Bearer tok-1");
        expect(apiCalls[1]?.headers.get("authorization")).toBe("Bearer tok-2");
      }
    );
  });
});

describe("chaos: OAuth token fetch typing", () => {
  test("accepts any fetch compatible token transport", async () => {
    const tokenFetch: TokenFetch = async () =>
      new Response(JSON.stringify({ access_token: "tok-typed", expires_in: 60 }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    const provider = new SingleFlightTokenProvider({ tokenUrl: "https://auth.test/token", fetch: tokenFetch });
    expect(await provider.getToken()).toBe("tok-typed");
  });
});
