import { describe, expect, test } from "bun:test";
import { withSingleFlightToken } from "../src/client";
import {
  chaosClient,
  deferred,
  mockTransport,
  tokenHarness,
  type RecordedCall,
} from "./helpers/mock-http";

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

describe("chaos: OAuth refresh races (single flight)", () => {
  test("eight concurrent requests share exactly one token refresh", async () => {
    const harness = tokenHarness(20);
    const transport = mockTransport(() => ({ body: JSON.stringify({ ok: true }) }));
    const authed = withSingleFlightToken(transport.fetch, harness.provider);
    const client = chaosClient({ fetch: authed, calls: transport.calls });

    await Promise.all(
      Array.from({ length: 8 }, (_value, index) => client.getAssessment({ id: `a-${index}` }))
    );

    expect(harness.calls).toBe(1);
    expect(harness.maxConcurrent).toBe(1);
    expect(transport.calls).toHaveLength(8);
    const tokens = new Set(transport.calls.map((call) => call.headers.get("authorization")));
    expect(tokens).toEqual(new Set(["Bearer token-1"]));
  });

  test("a cached token is reused without another refresh", async () => {
    const harness = tokenHarness(5);
    const transport = mockTransport(() => ({ body: "{}" }));
    const authed = withSingleFlightToken(transport.fetch, harness.provider);
    const client = chaosClient({ fetch: authed, calls: transport.calls });

    await client.getPortfolioSummary();
    await client.getPortfolioPreferences();
    await client.getLatestAssessmentId();

    expect(harness.calls).toBe(1);
    expect(callAt(transport.calls, 2).headers.get("authorization")).toBe("Bearer token-1");
  });

  test("an expired token triggers exactly one new refresh for the next burst", async () => {
    const harness = tokenHarness(10, 30);
    const transport = mockTransport(() => ({ body: "{}" }));
    const authed = withSingleFlightToken(transport.fetch, harness.provider);
    const client = chaosClient({ fetch: authed, calls: transport.calls });

    await client.getPortfolioSummary();
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 40);
    });
    await Promise.all([
      client.getPortfolioSummary(),
      client.getPortfolioSummary(),
      client.getPortfolioSummary(),
    ]);

    expect(harness.calls).toBe(2);
    expect(harness.maxConcurrent).toBe(1);
    expect(callAt(transport.calls, 3).headers.get("authorization")).toBe("Bearer token-2");
  });

  test("a failing refresh is retried by the next request instead of being cached", async () => {
    let attempts = 0;
    const provider = async (): Promise<string | undefined> => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("identity provider unavailable");
      }
      return "recovered-token";
    };
    const transport = mockTransport(() => ({ body: "{}" }));
    const authed = withSingleFlightToken(transport.fetch, provider);
    const client = chaosClient({ fetch: authed, calls: transport.calls }, { maxRetries: 0 });

    await expect(client.getPortfolioSummary()).rejects.toThrow(/identity provider unavailable/);
    await client.getPortfolioSummary();

    expect(attempts).toBe(2);
    expect(transport.calls).toHaveLength(1);
    expect(callAt(transport.calls, 0).headers.get("authorization")).toBe("Bearer recovered-token");
  });

  test("a refresh that returns no token leaves the authorization header unset", async () => {
    const transport = mockTransport(() => ({ body: "{}" }));
    const authed = withSingleFlightToken(transport.fetch, () => Promise.resolve(undefined));
    const client = chaosClient({ fetch: authed, calls: transport.calls });

    await client.getPortfolioSummary();

    expect(callAt(transport.calls, 0).headers.get("authorization")).toBeNull();
  });

  test("the token is refreshed once while a slow request is still in flight", async () => {
    const gate = deferred();
    const harness = tokenHarness(5);
    const transport = mockTransport((_call, index) =>
      index === 0 ? { gate: gate.promise, body: "{}" } : { body: "{}" }
    );
    const authed = withSingleFlightToken(transport.fetch, harness.provider);
    const client = chaosClient({ fetch: authed, calls: transport.calls });

    const slow = client.getPortfolioSummary();
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 10);
    });
    const fast = Promise.all([client.getPortfolioSummary(), client.getPortfolioSummary()]);
    gate.resolve();
    await Promise.all([slow, fast]);

    expect(harness.calls).toBe(1);
    expect(transport.calls).toHaveLength(3);
  });

  test("an already aborted request never refreshes a token", async () => {
    const harness = tokenHarness(5);
    const transport = mockTransport(() => ({ body: "{}" }));
    const authed = withSingleFlightToken(transport.fetch, harness.provider);
    const controller = new AbortController();
    controller.abort();

    await expect(
      authed("https://migrationhub-strategy.us-east-1.amazonaws.com/x", {
        signal: controller.signal,
      })
    ).rejects.toThrow();
    expect(harness.calls).toBe(0);
    expect(transport.calls).toHaveLength(0);
  });

  test("custom header and scheme are honoured", async () => {
    const transport = mockTransport(() => ({ body: "{}" }));
    const authed = withSingleFlightToken(transport.fetch, () => Promise.resolve("abc123"), {
      header: "x-api-key",
      scheme: "",
    });

    await authed("https://migrationhub-strategy.us-east-1.amazonaws.com/y");

    expect(callAt(transport.calls, 0).headers.get("x-api-key")).toBe("abc123");
    expect(callAt(transport.calls, 0).headers.get("authorization")).toBeNull();
  });

  test("concurrent waiters all observe a rejected refresh and no request is sent", async () => {
    let attempts = 0;
    const provider = async (): Promise<string | undefined> => {
      attempts += 1;
      throw new Error("token endpoint 500");
    };
    const transport = mockTransport(() => ({ body: "{}" }));
    const authed = withSingleFlightToken(transport.fetch, provider);

    const settled = await Promise.allSettled([
      authed("https://migrationhub-strategy.us-east-1.amazonaws.com/a"),
      authed("https://migrationhub-strategy.us-east-1.amazonaws.com/b"),
    ]);

    expect(settled.map((entry) => entry.status)).toEqual(["rejected", "rejected"]);
    expect(attempts).toBe(1);
    expect(transport.calls).toHaveLength(0);
  });
});
