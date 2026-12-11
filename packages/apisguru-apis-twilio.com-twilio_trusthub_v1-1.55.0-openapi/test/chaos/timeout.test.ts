import { describe, expect, test } from "bun:test";
import { createClient } from "../../src/client.js";
import { jsonStep, startChaosServer, type ChaosServer, type Step } from "./mock-server.js";

async function withServer<T>(steps: readonly Step[], run: (server: ChaosServer) => Promise<T>): Promise<T> {
  const server = startChaosServer(steps);
  try {
    return await run(server);
  } finally {
    await server.stop();
  }
}

describe("chaos: AbortController timeouts and cancellation", () => {
  test("aborts a hanging request once the timeout elapses", async () => {
    await withServer([{ hang: true }], async (server) => {
      const client = createClient({ baseUrl: server.baseUrl, timeoutMs: 20, maxRetries: 0 });
      await expect(client.listPolicies()).rejects.toThrow();
      expect(server.requests.length).toBe(1);
    });
  });

  test("retries a timed out request and succeeds on a later attempt", async () => {
    await withServer([{ hang: true }, jsonStep({ sid: "RN1", friendly_name: "policy" })], async (server) => {
      const client = createClient({ baseUrl: server.baseUrl, timeoutMs: 20, maxRetries: 1, baseDelayMs: 1 });
      const policy = await client.fetchPolicies("RN1");
      expect(policy.sid).toBe("RN1");
      expect(server.requests.length).toBe(2);
    });
  });

  test("gives up after the retry budget on a permanently hanging endpoint", async () => {
    await withServer([{ hang: true }], async (server) => {
      const client = createClient({ baseUrl: server.baseUrl, timeoutMs: 20, maxRetries: 2, baseDelayMs: 1 });
      await expect(client.fetchEndUser("IT1")).rejects.toThrow();
      expect(server.requests.length).toBe(3);
    });
  });

  test("applies a fresh timeout budget to every retry attempt", async () => {
    await withServer([{ hang: true }, { hang: true }, jsonStep({ sid: "BU1" })], async (server) => {
      const client = createClient({ baseUrl: server.baseUrl, timeoutMs: 20, maxRetries: 2, baseDelayMs: 1 });
      const profile = await client.fetchCustomerProfile("BU1");
      expect(profile.sid).toBe("BU1");
      expect(server.requests.length).toBe(3);
    });
  });

  test("completes a slow but in budget response without aborting", async () => {
    await withServer([{ status: 200, body: JSON.stringify({ sid: "BU1" }), delayMs: 25 }], async (server) => {
      const client = createClient({ baseUrl: server.baseUrl, timeoutMs: 2_000, maxRetries: 0 });
      const profile = await client.fetchCustomerProfile("BU1");
      expect(profile.sid).toBe("BU1");
    });
  });

  test("does not delay a fast response by the configured timeout", async () => {
    await withServer([jsonStep({ sid: "BU1" })], async (server) => {
      const client = createClient({ baseUrl: server.baseUrl, timeoutMs: 30_000 });
      const started = Date.now();
      await client.fetchCustomerProfile("BU1");
      expect(Date.now() - started).toBeLessThan(5_000);
    });
  });

  test("propagates a network level rejection after exhausting retries", async () => {
    const client = createClient({
      baseUrl: "http://127.0.0.1:1",
      fetch: async () => {
        throw new TypeError("network down");
      },
      maxRetries: 1,
      baseDelayMs: 1,
      timeoutMs: 50,
    });
    await expect(client.listPolicies()).rejects.toThrow("network down");
  });

  test("recovers when a network level rejection is followed by a good response", async () => {
    let calls = 0;
    const client = createClient({
      baseUrl: "http://127.0.0.1:1",
      fetch: async () => {
        calls += 1;
        if (calls === 1) throw new TypeError("network blip");
        return new Response(JSON.stringify({ sid: "BU1" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      },
      maxRetries: 1,
      baseDelayMs: 1,
      timeoutMs: 50,
    });
    const profile = await client.fetchCustomerProfile("BU1");
    expect(profile.sid).toBe("BU1");
    expect(calls).toBe(2);
  });
});
