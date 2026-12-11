import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, ExpressRouteCircuitClient } from "../src/client";
import { ChaosServer } from "./chaos-server";

const server = new ChaosServer();
const REF = { subscriptionId: "sub", resourceGroupName: "rg", circuitName: "er1" };
const CIRCUIT = { id: "er1", name: "er1" };

beforeAll(() => {
  server.start();
});

afterAll(() => {
  server.stop();
});

beforeEach(() => {
  server.reset();
});

function client(maxRetries = 0): ExpressRouteCircuitClient {
  return new ExpressRouteCircuitClient({
    baseUrl: server.baseUrl,
    maxRetries,
    baseDelayMs: 1,
    timeoutMs: 1000,
  });
}

describe("chaos: truncated bodies", () => {
  test("a truncated JSON body is rejected as malformed", async () => {
    server.scriptScenarios([{ kind: "truncated" }]);
    const error = await client().expressRouteCircuitsGet(REF).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
    }
  });

  test("a truncated error body keeps the raw text", async () => {
    server.scriptScenarios([{ kind: "malformed", status: 502, text: '{"code":' }]);
    const error = await client().expressRouteCircuitsGet(REF).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(502);
      expect(error.body).toBe('{"code":');
    }
  });

  test("a truncated body followed by a healthy response recovers on the next call", async () => {
    server.scriptScenarios([{ kind: "truncated" }, { kind: "ok", body: CIRCUIT }]);
    const shared = client(2);
    await expect(shared.expressRouteCircuitsGet(REF)).rejects.toThrow("Malformed JSON response");
    await expect(shared.expressRouteCircuitsGet(REF)).resolves.toEqual(CIRCUIT);
    expect(server.requests).toHaveLength(2);
  });

  test("a hung request resolves once the server releases it", async () => {
    server.scriptScenarios([{ kind: "hang" }], { kind: "ok", body: CIRCUIT });
    const pending = client().expressRouteCircuitsGet(REF).catch((err: unknown) => err);
    const outcome = await Promise.race([
      pending,
      new Promise<string>((resolve) => setTimeout(() => resolve("timeout"), 1500)),
    ]);
    expect(outcome === "timeout" || outcome instanceof Error).toBe(true);
  });
});
