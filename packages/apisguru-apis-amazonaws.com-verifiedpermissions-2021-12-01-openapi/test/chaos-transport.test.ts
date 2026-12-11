import { describe, expect, test } from "bun:test";
import {
  SDK_ENDPOINTS,
  VerifiedPermissionsApiError,
  VerifiedPermissionsClient,
  type JsonObject,
  type VerifiedPermissionsClientConfig,
} from "../src/client";
import { startChaosServer, type ChaosReply, type ChaosRequest, type ChaosServer } from "./support/chaos-server";

const DECISION = { decision: "ALLOW", determiningPolicies: [], errors: [] };

async function withServer(
  behaviour: (request: ChaosRequest, index: number) => ChaosReply,
  run: (server: ChaosServer) => Promise<void>
): Promise<void> {
  const server = startChaosServer(behaviour);
  try {
    await run(server);
  } finally {
    await server.stop();
  }
}

function clientFor(
  server: ChaosServer,
  overrides: Partial<VerifiedPermissionsClientConfig> = {}
): VerifiedPermissionsClient {
  return new VerifiedPermissionsClient({ baseUrl: server.url, timeoutMs: 1000, ...overrides });
}

function always(body: unknown): (request: ChaosRequest) => ChaosReply {
  return () => ({ kind: "json", status: 200, body });
}

describe("chaos: 429 rate limiting", () => {
  test("retries a 429 with Retry-After and then succeeds", async () => {
    await withServer(
      (_request, index) =>
        index === 0
          ? { kind: "text", status: 429, body: "slow down", headers: { "Retry-After": "0" } }
          : { kind: "json", status: 200, body: { policyStores: [] } },
      async (server) => {
        const client = clientFor(server, { maxRetries: 1 });
        const result = await client.listPolicyStores({});
        expect(result.policyStores).toEqual([]);
        expect(server.count()).toBe(2);
      }
    );
  });

  test("waits for the backoff before retrying", async () => {
    await withServer(
      (_request, index) =>
        index === 0
          ? { kind: "text", status: 429, body: "slow down", headers: { "Retry-After": "0" } }
          : { kind: "json", status: 200, body: DECISION },
      async (server) => {
        const client = clientFor(server, { maxRetries: 1 });
        const started = Date.now();
        await client.isAuthorized({ policyStoreId: "PS1" });
        expect(Date.now() - started).toBeGreaterThanOrEqual(30);
      }
    );
  });

  test("surfaces a 429 after exhausting retries", async () => {
    await withServer(
      () => ({ kind: "text", status: 429, body: "throttled" }),
      async (server) => {
        const client = clientFor(server, { maxRetries: 2 });
        let caught: unknown;
        try {
          await client.getPolicy({ policyStoreId: "PS1", policyId: "SP1" });
        } catch (error) {
          caught = error;
        }
        expect(caught).toBeInstanceOf(VerifiedPermissionsApiError);
        expect((caught as VerifiedPermissionsApiError).status).toBe(429);
        expect((caught as VerifiedPermissionsApiError).body).toBe("throttled");
        expect(server.count()).toBe(3);
      }
    );
  });

  test("replays the identical body on every retry", async () => {
    await withServer(
      (_request, index) =>
        index < 2
          ? { kind: "text", status: 429, body: "slow" }
          : { kind: "json", status: 200, body: { policyStoreId: "PS1" } },
      async (server) => {
        const client = clientFor(server, { maxRetries: 2 });
        await client.getPolicyStore({ policyStoreId: "PS1" });
        expect(server.count()).toBe(3);
        const bodies = server.requests.map((request) => request.body);
        expect(new Set(bodies).size).toBe(1);
        expect(JSON.parse(bodies[0] ?? "{}") as JsonObject).toEqual({ policyStoreId: "PS1" });
      }
    );
  });
});

describe("chaos: transient 5xx outages", () => {
  for (const status of [500, 502, 503, 504]) {
    test(`retries a ${status} and then succeeds`, async () => {
      await withServer(
        (_request, index) =>
          index === 0
            ? { kind: "text", status, body: "transient" }
            : { kind: "json", status: 200, body: DECISION },
        async (server) => {
          const client = clientFor(server, { maxRetries: 2 });
          const result = await client.isAuthorized({ policyStoreId: "PS1" });
          expect(result.decision).toBe("ALLOW");
          expect(server.count()).toBe(2);
        }
      );
    });
  }

  test("stops retrying a 503 after maxRetries", async () => {
    await withServer(
      () => ({ kind: "text", status: 503, body: "unavailable" }),
      async (server) => {
        const client = clientFor(server, { maxRetries: 1 });
        await expect(client.deletePolicyStore({ policyStoreId: "PS1" })).rejects.toBeInstanceOf(
          VerifiedPermissionsApiError
        );
        expect(server.count()).toBe(2);
      }
    );
  });

  test("never retries a client error", async () => {
    await withServer(
      () => ({ kind: "json", status: 400, body: { __type: "ValidationException", message: "bad" } }),
      async (server) => {
        const client = clientFor(server, { maxRetries: 3 });
        let caught: unknown;
        try {
          await client.createPolicy({ policyStoreId: "PS1", definition: {} });
        } catch (error) {
          caught = error;
        }
        expect((caught as VerifiedPermissionsApiError).status).toBe(400);
        expect(server.count()).toBe(1);
      }
    );
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging response when the timeout elapses", async () => {
    await withServer(
      () => ({ kind: "hang" }),
      async (server) => {
        const client = clientFor(server, { timeoutMs: 20, maxRetries: 0 });
        await expect(client.getSchema({ policyStoreId: "PS1" })).rejects.toThrow();
      }
    );
  });

  test("retries once after a timeout and then succeeds", async () => {
    await withServer(
      (_request, index) =>
        index === 0 ? { kind: "hang" } : { kind: "json", status: 200, body: DECISION },
      async (server) => {
        const client = clientFor(server, { timeoutMs: 20, maxRetries: 1 });
        const result = await client.isAuthorized({ policyStoreId: "PS1" });
        expect(result.decision).toBe("ALLOW");
        expect(server.count()).toBe(2);
      }
    );
  });

  test("an external abort signal cancels a hanging request", async () => {
    await withServer(
      () => ({ kind: "hang" }),
      async (server) => {
        const client = clientFor(server, { timeoutMs: 5000, maxRetries: 0 });
        const controller = new AbortController();
        const pending = client.isAuthorizedWithToken(
          { policyStoreId: "PS1" },
          { signal: controller.signal }
        );
        setTimeout(() => controller.abort(), 5);
        await expect(pending).rejects.toThrow();
      }
    );
  });
});

describe("chaos: malformed and empty bodies", () => {
  test("keeps raw text when a success body is not JSON", async () => {
    await withServer(
      () => ({ kind: "text", status: 200, body: '{"decision":' }),
      async (server) => {
        const client = clientFor(server);
        const result = await client.isAuthorized({ policyStoreId: "PS1" });
        expect(result as unknown as string).toBe('{"decision":');
      }
    );
  });

  test("preserves a non-JSON error body", async () => {
    await withServer(
      () => ({ kind: "text", status: 400, body: "<html>bad request</html>" }),
      async (server) => {
        const client = clientFor(server, { maxRetries: 0 });
        let caught: unknown;
        try {
          await client.getPolicy({ policyStoreId: "PS1", policyId: "SP1" });
        } catch (error) {
          caught = error;
        }
        expect((caught as VerifiedPermissionsApiError).body).toBe("<html>bad request</html>");
      }
    );
  });

  test("resolves an empty 204 response as undefined", async () => {
    await withServer(
      () => ({ kind: "empty", status: 204 }),
      async (server) => {
        const client = clientFor(server);
        const result = await client.deletePolicy({ policyStoreId: "PS1", policyId: "SP1" });
        expect(result).toBeUndefined();
        expect(server.count()).toBe(1);
      }
    );
  });

  test("resolves an empty 200 body as undefined", async () => {
    await withServer(
      () => ({ kind: "text", status: 200, body: "" }),
      async (server) => {
        const client = clientFor(server);
        expect(await client.deletePolicyStore({ policyStoreId: "PS1" })).toBeUndefined();
      }
    );
  });

  test("reassembles a chunked response stream", async () => {
    await withServer(
      () => ({
        kind: "stream",
        status: 200,
        chunks: ['{"decision":"AL', 'LOW","determiningPolicies":[],', '"errors":[]}'],
      }),
      async (server) => {
        const client = clientFor(server);
        const result = await client.isAuthorized({ policyStoreId: "PS1" });
        expect(result.decision).toBe("ALLOW");
      }
    );
  });
});

describe("chaos: routing over a live socket", () => {
  test("dispatches every SDK method with its X-Amz-Target", async () => {
    await withServer(always({ ok: true }), async (server) => {
      const client = clientFor(server);
      const proto = Object.getPrototypeOf(client) as Record<string, unknown>;
      const expected = SDK_ENDPOINTS.map(
        (endpoint) => endpoint.operationId.charAt(0).toLowerCase() + endpoint.operationId.slice(1)
      );
      for (const name of expected) {
        const method = proto[name] as (body: JsonObject) => Promise<unknown>;
        expect(typeof method).toBe("function");
        await method.call(client, {});
      }
      expect(server.targets()).toEqual(
        SDK_ENDPOINTS.map((endpoint) => `VerifiedPermissions.${endpoint.operationId}`)
      );
    });
  });

  test("sends pagination in the query string before the routing fragment", async () => {
    await withServer(always({ policyStores: [] }), async (server) => {
      const client = clientFor(server);
      await client.listPolicyStores({ maxResults: 5, nextToken: "t1" });
      expect(server.requests[0]?.search).toBe("?maxResults=5&nextToken=t1");
      expect(server.requests[0]?.path).toBe("/");
    });
  });

  test("forwards default and per-call headers", async () => {
    await withServer(always({}), async (server) => {
      const client = clientFor(server, { headers: { "X-Amz-Security-Token": "session" } });
      await client.getPolicy(
        { policyStoreId: "PS1", policyId: "SP1" },
        { headers: { "X-Request-Id": "req-1" } }
      );
      const headers = server.requests[0]?.headers;
      expect(headers?.get("content-type")).toBe("application/json");
      expect(headers?.get("x-amz-security-token")).toBe("session");
      expect(headers?.get("x-request-id")).toBe("req-1");
      expect(headers?.get("x-amz-target")).toBe("VerifiedPermissions.GetPolicy");
    });
  });
});
