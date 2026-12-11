import { describe, expect, test } from "bun:test";
import { ApiError, createClient } from "../../src/client.js";
import { OAuthError, SingleFlightTokenProvider } from "../../src/oauth.js";
import { callTool, createToolContext } from "../../src/mcp.js";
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

describe("chaos: retry policy edges", () => {
  test("falls back to exponential backoff when Retry-After is not numeric", async () => {
    await withServer(
      [{ status: 429, body: "slow down", headers: { "retry-after": "soon" } }, jsonStep({ sid: "BU1" })],
      async (server) => {
        const started = Date.now();
        const profile = await createClient({ baseUrl: server.baseUrl, baseDelayMs: 1 }).fetchCustomerProfile("BU1");
        expect(profile.sid).toBe("BU1");
        expect(server.requests.length).toBe(2);
        expect(Date.now() - started).toBeLessThan(1_000);
      }
    );
  });

  test("caps a huge Retry-After value at two seconds", async () => {
    await withServer(
      [{ status: 429, body: "slow down", headers: retryAfter(30) }, jsonStep({ sid: "BU1" })],
      async (server) => {
        const started = Date.now();
        await createClient({ baseUrl: server.baseUrl }).fetchCustomerProfile("BU1");
        const elapsed = Date.now() - started;
        expect(elapsed).toBeGreaterThanOrEqual(1_500);
        expect(elapsed).toBeLessThan(4_000);
        expect(server.requests.length).toBe(2);
      }
    );
  });

  test("retries a mixed 429, 502 and 503 sequence before succeeding", async () => {
    await withServer(
      [
        { status: 429, body: "", headers: retryAfter(0.001) },
        { status: 502, body: "" },
        { status: 503, body: "" },
        jsonStep({ sid: "RN1" }),
      ],
      async (server) => {
        const client = createClient({ baseUrl: server.baseUrl, maxRetries: 3, baseDelayMs: 1 });
        const policy = await client.fetchPolicies("RN1");
        expect(policy.sid).toBe("RN1");
        expect(server.requests.length).toBe(4);
      }
    );
  });

  test("replays the form body unchanged on every retry", async () => {
    await withServer([{ status: 503, body: "" }, jsonStep({ sid: "BU1" }, 201)], async (server) => {
      const client = createClient({ baseUrl: server.baseUrl, baseDelayMs: 1 });
      await client.createCustomerProfile({
        FriendlyName: "Primary",
        Email: "ops@example.test",
        PolicySid: "RN1",
      });
      expect(server.requests.length).toBe(2);
      expect(server.requests[0]?.body).toBe(server.requests[1]?.body);
      expect(new URLSearchParams(server.requests[1]?.body ?? "").get("FriendlyName")).toBe("Primary");
    });
  });

  test("does not retry a 500 and keeps the parsed error body", async () => {
    await withServer([jsonStep({ code: 20500, message: "boom" }, 500)], async (server) => {
      const client = createClient({ baseUrl: server.baseUrl, baseDelayMs: 1 });
      try {
        await client.listPolicies();
        throw new Error("expected the request to fail");
      } catch (error) {
        expect(error).toBeInstanceOf(ApiError);
        expect((error as ApiError).status).toBe(500);
        expect((error as ApiError).body).toEqual({ code: 20500, message: "boom" });
      }
      expect(server.requests.length).toBe(1);
    });
  });

  test("with maxRetries zero a single 429 is surfaced immediately", async () => {
    await withServer([{ status: 429, body: '{"code":20429}', headers: retryAfter(0.001) }], async (server) => {
      const client = createClient({ baseUrl: server.baseUrl, maxRetries: 0 });
      try {
        await client.fetchEndUser("IT1");
        throw new Error("expected the request to fail");
      } catch (error) {
        expect(error).toBeInstanceOf(ApiError);
        expect((error as ApiError).body).toEqual({ code: 20429 });
      }
      expect(server.requests.length).toBe(1);
    });
  });

  test("concurrent requests each drive their own retry through the shared server state", async () => {
    await withServer(
      [
        { status: 503, body: "" },
        { status: 429, body: "", headers: retryAfter(0.001) },
        jsonStep({ sid: "BU1" }),
        jsonStep({ sid: "BU2" }),
      ],
      async (server) => {
        const client = createClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 2 });
        const [first, second] = await Promise.all([
          client.fetchCustomerProfile("BU1"),
          client.fetchCustomerProfile("BU2"),
        ]);
        expect(server.requests.length).toBe(4);
        expect(new Set([first.sid ?? "", second.sid ?? ""])).toEqual(new Set(["BU1", "BU2"]));
      }
    );
  });

  test("resolves undefined when a create call answers 204", async () => {
    await withServer([{ status: 204 }], async (server) => {
      const client = createClient({ baseUrl: server.baseUrl });
      const created = client.createTrustProduct({ FriendlyName: "p", Email: "a@b.test", PolicySid: "RN1" });
      await expect(created).resolves.toBeUndefined();
      expect(server.requests[0]?.method).toBe("POST");
      expect(server.requests[0]?.path).toBe("/v1/TrustProducts");
    });
  });

  test("propagates a 401 without retrying the plain client", async () => {
    await withServer([{ status: 401, body: "unauthorized" }], async (server) => {
      const client = createClient({ baseUrl: server.baseUrl, maxRetries: 2 });
      await expect(client.fetchCustomerProfile("BU1")).rejects.toBeInstanceOf(ApiError);
      expect(server.requests.length).toBe(1);
    });
  });

  test("MCP dispatch surfaces the ApiError of an exhausted retry budget", async () => {
    await withServer([{ status: 503, body: "" }], async (server) => {
      const context = createToolContext({ baseUrl: server.baseUrl });
      await expect(callTool("trusthub_FetchCustomerProfile", { sid: "BU1" }, context)).rejects.toBeInstanceOf(
        ApiError
      );
      expect(server.requests.length).toBeGreaterThanOrEqual(2);
    });
  });
});

describe("chaos: OAuth refresh races under pressure", () => {
  test("a 503 token response is retried once for every waiting caller", async () => {
    await withServer([{ status: 503, body: "" }, jsonStep(TOKEN)], async (server) => {
      const provider = new SingleFlightTokenProvider({
        tokenUrl: `${server.baseUrl}/oauth/token`,
        baseDelayMs: 1,
      });
      const tokens = await Promise.all(Array.from({ length: 10 }, () => provider.getToken()));
      expect(new Set(tokens)).toEqual(new Set(["tok-1"]));
      expect(server.requests.length).toBe(2);
      expect(provider.refreshCount).toBe(1);
    });
  });

  test("invalidating a stale token keeps the current one", async () => {
    await withServer([jsonStep(TOKEN), jsonStep({ ...TOKEN, access_token: "tok-2" })], async (server) => {
      const provider = new SingleFlightTokenProvider({ tokenUrl: `${server.baseUrl}/oauth/token` });
      expect(await provider.getToken()).toBe("tok-1");
      provider.invalidate("tok-1");
      expect(await provider.getToken()).toBe("tok-2");
      provider.invalidate("tok-1");
      expect(await provider.getToken()).toBe("tok-2");
      expect(server.requests.length).toBe(2);
    });
  });

  test("a hung token endpoint is aborted by the timeout and the next call retries", async () => {
    await withServer([{ hang: true }, jsonStep(TOKEN)], async (server) => {
      const provider = new SingleFlightTokenProvider({
        tokenUrl: `${server.baseUrl}/oauth/token`,
        timeoutMs: 20,
        maxRetries: 0,
      });
      await expect(provider.getToken()).rejects.toThrow();
      expect(provider.isRefreshing).toBe(false);
      expect(await provider.getToken()).toBe("tok-1");
    });
  });

  test("refreshes when the cached token crosses the expiry skew", async () => {
    let clock = 0;
    await withServer(
      [jsonStep({ access_token: "tok-1", expires_in: 60 }), jsonStep({ access_token: "tok-2", expires_in: 60 })],
      async (server) => {
        const provider = new SingleFlightTokenProvider({
          tokenUrl: `${server.baseUrl}/oauth/token`,
          now: () => clock,
          skewMs: 10_000,
        });
        expect(await provider.getToken()).toBe("tok-1");
        clock = 20_000;
        expect(await provider.getToken()).toBe("tok-1");
        clock = 55_000;
        expect(await provider.getToken()).toBe("tok-2");
        expect(server.requests.length).toBe(2);
      }
    );
  });

  test("a malformed token body clears the in-flight slot", async () => {
    await withServer([{ status: 200, body: "{" }, jsonStep(TOKEN)], async (server) => {
      const provider = new SingleFlightTokenProvider({ tokenUrl: `${server.baseUrl}/oauth/token` });
      await expect(provider.getToken()).rejects.toBeInstanceOf(OAuthError);
      expect(provider.isRefreshing).toBe(false);
      expect(await provider.getToken()).toBe("tok-1");
    });
  });
});
