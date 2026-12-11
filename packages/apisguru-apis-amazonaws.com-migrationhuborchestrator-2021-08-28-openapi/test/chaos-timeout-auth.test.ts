/**
 * Stateful chaos mock suite: timeouts, cancellation and the single-flight
 * OAuth token refresh race.
 */
import { describe, expect, test } from "bun:test";
import { MigrationHubOrchestratorClient, SingleFlightTokenProvider } from "../src/index";
import { WORKFLOW, hangingFetch, json, mockFetch, tick } from "./support";

describe("chaos: timeouts and cancellation", () => {
  test("AbortController timeout rejects a hung request", async () => {
    const hung = hangingFetch();
    const client = new MigrationHubOrchestratorClient({
      fetch: hung.fetch,
      timeoutMs: 10,
      maxRetries: 0,
    });

    await expect(client.getWorkflow(WORKFLOW)).rejects.toThrow();
    expect(hung.calls).toBe(1);
  });

  test("a timeout is retried until the budget is exhausted", async () => {
    const hung = hangingFetch();
    const client = new MigrationHubOrchestratorClient({
      fetch: hung.fetch,
      timeoutMs: 5,
      maxRetries: 2,
    });

    await expect(client.listPlugins()).rejects.toThrow();
    expect(hung.calls).toBe(3);
  });

  test("a slow response within the timeout still resolves", async () => {
    const { fetch } = mockFetch(async () => {
      await tick(15);
      return json({ id: WORKFLOW, status: "PAUSED" });
    });
    const client = new MigrationHubOrchestratorClient({ fetch, timeoutMs: 1_000 });

    expect((await client.getWorkflow(WORKFLOW)).status).toBe("PAUSED");
  });

  test("an external AbortSignal cancels an in-flight request", async () => {
    const hung = hangingFetch();
    const controller = new AbortController();
    const client = new MigrationHubOrchestratorClient({
      fetch: hung.fetch,
      timeoutMs: 5_000,
      maxRetries: 0,
      signal: controller.signal,
    });

    const pending = client.getWorkflow(WORKFLOW);
    setTimeout(() => {
      controller.abort();
    }, 5);

    await expect(pending).rejects.toThrow();
  });

  test("an already-aborted signal fails fast without waiting for the timeout", async () => {
    const hung = hangingFetch();
    const controller = new AbortController();
    controller.abort();
    const client = new MigrationHubOrchestratorClient({
      fetch: hung.fetch,
      timeoutMs: 5_000,
      maxRetries: 0,
      signal: controller.signal,
    });
    const started = Date.now();

    await expect(client.stopWorkflow(WORKFLOW)).rejects.toThrow();
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("a per-request signal is accepted alongside the client signal", async () => {
    const { fetch } = mockFetch(() => json({ id: WORKFLOW, status: "COMPLETED" }));
    const client = new MigrationHubOrchestratorClient({ fetch, timeoutMs: 1_000 });
    const controller = new AbortController();

    const res = await client.getWorkflow(WORKFLOW, { signal: controller.signal });

    expect(res.status).toBe("COMPLETED");
  });

  test("a transport that throws is retried and then wrapped", async () => {
    let attempts = 0;
    const { fetch } = mockFetch(() => {
      attempts += 1;
      throw new Error("socket hang up");
    });
    const client = new MigrationHubOrchestratorClient({ fetch, maxRetries: 1 });

    await expect(client.getWorkflow(WORKFLOW)).rejects.toThrow(/socket hang up/);
    expect(attempts).toBe(2);
  });
});

describe("chaos: OAuth refresh race", () => {
  test("concurrent callers share a single in-flight refresh", async () => {
    let refreshes = 0;
    const provider = new SingleFlightTokenProvider(async () => {
      refreshes += 1;
      const issued = refreshes;
      await tick(10);
      return `token-${issued}`;
    });

    const tokens = await Promise.all(Array.from({ length: 32 }, () => provider.getToken()));

    expect(refreshes).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(["token-1"]));
  });

  test("a failed refresh clears the in-flight slot so the next call retries", async () => {
    let attempts = 0;
    const provider = new SingleFlightTokenProvider(async () => {
      attempts += 1;
      if (attempts === 1) {
        await tick(5);
        throw new Error("refresh failed");
      }
      return "token-ok";
    });

    const results = await Promise.allSettled([provider.getToken(), provider.getToken()]);

    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
    expect(await provider.getToken()).toBe("token-ok");
    expect(attempts).toBe(2);
  });

  test("a cached token is reused until it expires", async () => {
    let refreshes = 0;
    const provider = new SingleFlightTokenProvider(async () => {
      refreshes += 1;
      return `token-${refreshes}`;
    }, 1_000);

    expect(await provider.getToken()).toBe("token-1");
    expect(await provider.getToken()).toBe("token-1");
    expect(refreshes).toBe(1);
  });

  test("an expired token triggers exactly one new refresh", async () => {
    let refreshes = 0;
    const provider = new SingleFlightTokenProvider(async () => {
      refreshes += 1;
      return `token-${refreshes}`;
    }, 1);

    expect(await provider.getToken()).toBe("token-1");
    await tick(10);
    const tokens = await Promise.all([
      provider.getToken(),
      provider.getToken(),
      provider.getToken(),
    ]);

    expect(refreshes).toBe(2);
    expect(new Set(tokens)).toEqual(new Set(["token-2"]));
  });

  test("invalidate during an in-flight refresh joins that refresh instead of stampeding", async () => {
    let refreshes = 0;
    const provider = new SingleFlightTokenProvider(async () => {
      refreshes += 1;
      const issued = refreshes;
      await tick(10);
      return `token-${issued}`;
    }, 60_000);

    const first = provider.getToken();
    await tick(1);
    provider.invalidate();
    const second = provider.getToken();
    const [a, b] = await Promise.all([first, second]);

    expect(a).toBe("token-1");
    expect(b).toBe("token-1");
    expect(refreshes).toBe(1);
    provider.invalidate();
    expect(await provider.getToken()).toBe("token-2");
  });

  test("a burst of requests against the mock server uses one refresh", async () => {
    let refreshes = 0;
    const provider = new SingleFlightTokenProvider(async () => {
      refreshes += 1;
      await tick(5);
      return "bearer-1";
    });
    const { fetch, calls } = mockFetch(() => json({ plugins: [] }));
    const client = new MigrationHubOrchestratorClient({ fetch });

    await Promise.all(
      Array.from({ length: 10 }, async () => {
        const token = await provider.getToken();
        return client.listPlugins({}, { headers: { Authorization: `Bearer ${token}` } });
      })
    );

    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(10);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer bearer-1");
  });
});
