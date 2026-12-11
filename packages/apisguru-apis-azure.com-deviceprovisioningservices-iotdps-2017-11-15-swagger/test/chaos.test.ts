import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, IotDpsClient, type ClientOptions, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { createChaosServer, delay, json, type ChaosServer } from "./chaos-mock";

const PARAMS = { subscriptionId: "sub", resourceGroupName: "rg", provisioningServiceName: "dps1" };
const KEY_RULE = { keyName: "testKey", primaryKey: "primary", rights: "RegistrationStatusWrite" };

let chaos: ChaosServer;

beforeAll(() => {
  chaos = createChaosServer();
});

afterAll(() => {
  chaos.stop();
});

function fast(options: ClientOptions = {}): ClientOptions {
  return { maxRetries: 2, baseDelayMs: 1, ...options };
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

describe("chaos: 429 rate limiting with Retry-After", () => {
  test("honours Retry-After and recovers on the third attempt", async () => {
    const scenario = chaos.scenario(
      (_req, hit) => (hit < 3 ? json({ Message: "throttled" }, 429, { "Retry-After": "0" }) : json(KEY_RULE)),
      fast()
    );
    const started = Date.now();
    const result = await scenario.client.listKeys(PARAMS);
    expect(JSON.stringify(result)).toContain("testKey");
    expect(scenario.requests()).toHaveLength(3);
    expect(Date.now() - started).toBeLessThan(2000);
  });

  test("falls back to exponential backoff when Retry-After is absent", async () => {
    const scenario = chaos.scenario(
      (_req, hit) => (hit === 1 ? json({}, 429) : json(KEY_RULE)),
      fast({ baseDelayMs: 2 })
    );
    await expect(scenario.client.listKeys(PARAMS)).resolves.toBeDefined();
    expect(scenario.requests()).toHaveLength(2);
  });

  test("caps a huge Retry-After instead of sleeping for hours", async () => {
    const scenario = chaos.scenario(
      (_req, hit) => (hit === 1 ? json({}, 429, { "Retry-After": "86400" }) : json(KEY_RULE)),
      fast()
    );
    const started = Date.now();
    await scenario.client.listKeys(PARAMS);
    expect(Date.now() - started).toBeLessThan(5000);
  });

  test("surfaces ApiError with status 429 once retries are exhausted", async () => {
    const scenario = chaos.scenario(() => json({ Code: "429" }, 429, { "Retry-After": "0" }), fast({ maxRetries: 1 }));
    const error = await scenario.client.listKeys(PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
    }
    expect(scenario.requests()).toHaveLength(2);
  });

  test("ignores a non-numeric Retry-After header", async () => {
    const scenario = chaos.scenario(
      (_req, hit) => (hit === 1 ? json({}, 429, { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" }) : json(KEY_RULE)),
      fast()
    );
    await expect(scenario.client.listKeys(PARAMS)).resolves.toBeDefined();
    expect(scenario.requests()).toHaveLength(2);
  });
});

describe("chaos: transient 502/503/504 outages", () => {
  for (const status of [502, 503, 504]) {
    test(`retries ${status} and recovers`, async () => {
      const scenario = chaos.scenario(
        (_req, hit) => (hit === 1 ? new Response("upstream down", { status }) : json(KEY_RULE)),
        fast()
      );
      await expect(scenario.client.listKeys(PARAMS)).resolves.toBeDefined();
      expect(scenario.requests()).toHaveLength(2);
    });
  }

  test("retries a mixed outage sequence 503 then 502 then 504 then success", async () => {
    const statuses = [503, 502, 504];
    const scenario = chaos.scenario(
      (_req, hit) => {
        const status = statuses[hit - 1];
        return status === undefined ? json(KEY_RULE) : new Response("", { status });
      },
      fast({ maxRetries: 3 })
    );
    await expect(scenario.client.listKeys(PARAMS)).resolves.toBeDefined();
    expect(scenario.requests()).toHaveLength(4);
  });

  test("does not retry a 500 which is not retryable", async () => {
    const scenario = chaos.scenario(() => json({ Code: "500" }, 500), fast({ maxRetries: 3 }));
    const error = await scenario.client.listKeys(PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
    }
    expect(scenario.requests()).toHaveLength(1);
  });

  test("retries a network failure and then succeeds", async () => {
    let attempts = 0;
    const flaky: FetchLike = async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("ECONNRESET");
      }
      return new Response(JSON.stringify(KEY_RULE), { status: 200 });
    };
    const client = new IotDpsClient({ fetch: flaky, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.listKeys(PARAMS)).resolves.toBeDefined();
    expect(attempts).toBe(2);
  });
});

describe("chaos: AbortController timeouts and cancellation", () => {
  test("aborts a hanging route via the per-attempt timeout", async () => {
    const scenario = chaos.scenario(async () => {
      await delay(250);
      return json(KEY_RULE);
    }, fast({ timeoutMs: 20, maxRetries: 0 }));
    const started = Date.now();
    const error = await scenario.client.listKeys(PARAMS).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(Date.now() - started).toBeLessThan(200);
  });

  test("retries after a timeout when retries remain", async () => {
    const scenario = chaos.scenario(
      async (_req, hit) => {
        if (hit === 1) {
          await delay(250);
        }
        return json(KEY_RULE);
      },
      fast({ timeoutMs: 150, maxRetries: 1 })
    );
    await expect(scenario.client.listKeys(PARAMS)).resolves.toBeDefined();
    expect(scenario.requests().length).toBeGreaterThanOrEqual(2);
  });

  test("respects a caller signal aborted mid-flight", async () => {
    const controller = new AbortController();
    const scenario = chaos.scenario(async () => {
      await delay(250);
      return json(KEY_RULE);
    }, fast({ timeoutMs: 5000, maxRetries: 0 }));
    setTimeout(() => controller.abort(), 10);
    const error = await scenario.client
      .listKeys(PARAMS, { signal: controller.signal })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
  });

  test("an already-aborted signal fails fast", async () => {
    const controller = new AbortController();
    controller.abort();
    const scenario = chaos.scenario(() => json(KEY_RULE), fast({ maxRetries: 0 }));
    await expect(scenario.client.listKeys(PARAMS, { signal: controller.signal })).rejects.toThrow();
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    const scenario = chaos.scenario(() => new Response("{oops:", { status: 200 }), fast({ maxRetries: 0 }));
    await expect(scenario.client.listKeys(PARAMS)).rejects.toThrow("Malformed JSON");
  });

  test("treats an empty 204 as an undefined result", async () => {
    const scenario = chaos.scenario(() => new Response(null, { status: 204 }), fast());
    await expect(scenario.client.deleteProvisioningService(PARAMS)).resolves.toBeUndefined();
  });

  test("treats an empty 202 body as an undefined result", async () => {
    const scenario = chaos.scenario(() => new Response("", { status: 202 }), fast());
    await expect(scenario.client.deleteCertificate({ ...PARAMS, certificateName: "cert" })).resolves.toBeUndefined();
  });

  test("keeps a malformed error body as text on a failure status", async () => {
    const scenario = chaos.scenario(() => new Response("<html>bad request</html>", { status: 400 }), fast());
    const error = await scenario.client.listKeys(PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<html>bad request</html>");
    }
  });

  test("strips prototype-polluting keys from a JSON response", async () => {
    const scenario = chaos.scenario(
      () => new Response('{"keyName":"testKey","rights":"RegistrationStatusWrite","__proto__":{"polluted":true}}'),
      fast()
    );
    const result = await scenario.client.listKeysForKeyName({ ...PARAMS, keyName: "testKey" });
    const record = result as unknown as Record<string, unknown>;
    expect(record.polluted).toBeUndefined();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("MCP tool reports a malformed JSON failure as an error result", async () => {
    const scenario = chaos.scenario(() => new Response("{oops:", { status: 200 }), fast({ maxRetries: 0 }));
    const server = createMcpServer(scenario.client);
    const result = await server.callTool("list_keys", PARAMS);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON");
  });
});

describe("chaos: concurrent single-flight OAuth refresh", () => {
  test("six concurrent calls share exactly one refresh", async () => {
    let refreshes = 0;
    let issued = 0;
    const scenario = chaos.scenario(
      () => json(KEY_RULE),
      fast({
        tokenProvider: async () => {
          refreshes += 1;
          issued += 1;
          await delay(10);
          return `token-${issued}`;
        },
      })
    );
    await Promise.all([
      scenario.client.listKeys(PARAMS),
      scenario.client.listCertificates(PARAMS),
      scenario.client.listValidSkus(PARAMS),
      scenario.client.operationsList(),
      scenario.client.listKeysForKeyName({ ...PARAMS, keyName: "k" }),
      scenario.client.getProvisioningService(PARAMS),
    ]);
    expect(refreshes).toBe(1);
    const auth = scenario.requests().map((entry) => entry.headers.get("Authorization"));
    expect(auth).toHaveLength(6);
    expect(auth.every((value) => value === "Bearer token-1")).toBe(true);
  });

  test("only one refresh is issued even when the authority is slow", async () => {
    let refreshes = 0;
    const scenario = chaos.scenario(
      () => json(KEY_RULE),
      fast({
        tokenProvider: async () => {
          refreshes += 1;
          await delay(30);
          return "slow-token";
        },
      })
    );
    await Promise.all(Array.from({ length: 8 }, () => scenario.client.listKeys(PARAMS)));
    expect(refreshes).toBe(1);
    expect(scenario.requests()).toHaveLength(8);
  });

  test("a rejected refresh is shared by concurrent callers and then retried", async () => {
    let attempts = 0;
    const scenario = chaos.scenario(
      () => json(KEY_RULE),
      fast({
        maxRetries: 0,
        tokenProvider: async () => {
          attempts += 1;
          await delay(5);
          if (attempts === 1) {
            throw new Error("authority unavailable");
          }
          return "recovered-token";
        },
      })
    );
    const settled = await Promise.all(
      [scenario.client.listKeys(PARAMS), scenario.client.listValidSkus(PARAMS)].map((pending) =>
        pending.catch((err: unknown) => err)
      )
    );
    expect(settled.every((entry) => entry instanceof Error)).toBe(true);
    expect(attempts).toBe(1);
    await expect(scenario.client.listKeys(PARAMS)).resolves.toBeDefined();
    expect(attempts).toBe(2);
  });

  test("a refresh that resolves after a caller aborted does not leak the token", async () => {
    const secret = "late-secret-token-value";
    let resolveRefresh: ((token: string) => void) | undefined;
    const scenario = chaos.scenario(
      () => json(KEY_RULE),
      fast({
        maxRetries: 0,
        tokenProvider: () =>
          new Promise<string>((resolve) => {
            resolveRefresh = resolve;
          }),
      })
    );
    const controller = new AbortController();
    const pending = scenario.client.listKeys(PARAMS, { signal: controller.signal }).catch((err: unknown) => err);
    controller.abort();
    resolveRefresh?.(secret);
    const error = await pending;
    expect(error instanceof Error).toBe(true);
    expect(messageOf(error)).not.toContain(secret);
  });

  test("a later call refreshes again once the previous token was consumed", async () => {
    let refreshes = 0;
    const scenario = chaos.scenario(
      () => json(KEY_RULE),
      fast({
        tokenProvider: async () => {
          refreshes += 1;
          return `token-${refreshes}`;
        },
      })
    );
    await scenario.client.listKeys(PARAMS);
    const first = scenario.requests()[0]?.headers.get("Authorization");
    await scenario.client.listKeys(PARAMS);
    const second = scenario.requests()[1]?.headers.get("Authorization");
    expect(first).toBe("Bearer token-1");
    expect(second).toBe("Bearer token-2");
    expect(refreshes).toBe(2);
  });
});
