import { describe, expect, test } from "bun:test";
import { ApiError, createClient, type ClientConfig } from "../../src/client.js";
import { jsonStep, retryAfter, startChaosServer, type ChaosServer, type Step } from "./mock-server.js";

async function withServer<T>(steps: readonly Step[], run: (server: ChaosServer) => Promise<T>): Promise<T> {
  const server = startChaosServer(steps);
  try {
    return await run(server);
  } finally {
    await server.stop();
  }
}

function clientFor(server: ChaosServer, overrides: ClientConfig = {}) {
  return createClient({
    baseUrl: server.baseUrl,
    baseDelayMs: 1,
    maxRetries: 2,
    timeoutMs: 2_000,
    ...overrides,
  });
}

describe("chaos: rate limits and transient outages", () => {
  test("retries a 429 honouring the Retry-After header before succeeding", async () => {
    await withServer(
      [
        { status: 429, body: "slow down", headers: retryAfter(0.001) },
        jsonStep({ sid: "IT1", friendly_name: "end user" }),
      ],
      async (server) => {
        const endUser = await clientFor(server).fetchEndUser("IT1");
        expect(endUser.sid).toBe("IT1");
        expect(server.requests.length).toBe(2);
      }
    );
  });

  test("retries a 429 without Retry-After using exponential backoff", async () => {
    await withServer(
      [{ status: 429, body: "slow down" }, { status: 429, body: "still slow" }, jsonStep({ sid: "BU1" })],
      async (server) => {
        const profile = await clientFor(server).fetchCustomerProfile("BU1");
        expect(profile.sid).toBe("BU1");
        expect(server.requests.length).toBe(3);
      }
    );
  });

  test("throws ApiError with status 429 once retries are exhausted", async () => {
    await withServer([{ status: 429, body: "slow down", headers: retryAfter(0.001) }], async (server) => {
      const client = clientFor(server, { maxRetries: 2 });
      const failure = client.fetchTrustProduct("BU1");
      await expect(failure).rejects.toBeInstanceOf(ApiError);
      try {
        await failure;
      } catch (error) {
        expect((error as ApiError).status).toBe(429);
      }
      expect(server.requests.length).toBe(3);
    });
  });

  test("retries 502, 503 and 504 transient gateway failures", async () => {
    await withServer(
      [
        { status: 502, body: "" },
        { status: 503, body: "" },
        { status: 504, body: "" },
        jsonStep({ sid: "RN1" }),
      ],
      async (server) => {
        const policy = await clientFor(server, { maxRetries: 3 }).fetchPolicies("RN1");
        expect(policy.sid).toBe("RN1");
        expect(server.requests.length).toBe(4);
      }
    );
  });

  test("does not retry a non retryable 400 and surfaces the parsed error body", async () => {
    await withServer([jsonStep({ code: 20001, message: "bad request" }, 400)], async (server) => {
      const client = clientFor(server);
      try {
        await client.createEndUser({ FriendlyName: "", Type: "individual" });
        throw new Error("expected the request to fail");
      } catch (error) {
        expect(error).toBeInstanceOf(ApiError);
        expect((error as ApiError).status).toBe(400);
        expect((error as ApiError).body).toEqual({ code: 20001, message: "bad request" });
      }
      expect(server.requests.length).toBe(1);
    });
  });

  test("keeps a malformed JSON error body as raw text on the ApiError", async () => {
    await withServer([{ status: 500, body: '{"broken": ' }], async (server) => {
      try {
        await clientFor(server).listPolicies();
        throw new Error("expected the request to fail");
      } catch (error) {
        expect(error).toBeInstanceOf(ApiError);
        expect((error as ApiError).body).toBe('{"broken": ');
      }
    });
  });

  test("returns raw text when a 200 response is not valid JSON", async () => {
    await withServer([{ status: 200, body: "[1, 2" }], async (server) => {
      const result = await clientFor(server).listEndUserType();
      expect(result).toBe("[1, 2" as unknown as typeof result);
    });
  });

  test("resolves undefined for an empty 204 delete response", async () => {
    await withServer([{ status: 204 }], async (server) => {
      await expect(clientFor(server).deleteEndUser("IT1")).resolves.toBeUndefined();
      expect(server.requests[0]?.method).toBe("DELETE");
      expect(server.requests[0]?.path).toBe("/v1/EndUsers/IT1");
    });
  });

  test("resolves undefined for an empty 200 body", async () => {
    await withServer([{ status: 200, body: "" }], async (server) => {
      await expect(clientFor(server).fetchEndUserType("ET1")).resolves.toBeUndefined();
    });
  });

  test("sends the configured auth and accept headers on every retry", async () => {
    await withServer(
      [{ status: 503, body: "" }, jsonStep({ sid: "BU1" })],
      async (server) => {
        await clientFor(server, { bearerToken: "token-1" }).fetchCustomerProfile("BU1");
        expect(server.requests.length).toBe(2);
        for (const request of server.requests) {
          expect(request.headers.get("authorization")).toBe("Bearer token-1");
          expect(request.headers.get("accept")).toBe("application/json");
        }
      }
    );
  });
});
