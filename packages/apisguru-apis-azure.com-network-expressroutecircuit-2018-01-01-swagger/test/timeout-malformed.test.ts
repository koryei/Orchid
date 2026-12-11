import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, ExpressRouteCircuitClient } from "../src/client";
import { HardenedExpressRouteCircuitClient } from "../src/secure";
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

function client(maxRetries = 0, timeoutMs = 800): ExpressRouteCircuitClient {
  return new ExpressRouteCircuitClient({
    baseUrl: server.baseUrl,
    maxRetries,
    baseDelayMs: 1,
    timeoutMs,
  });
}

describe("chaos: AbortController timeouts", () => {
  test("aborts a hanging request after timeoutMs", async () => {
    server.scriptScenarios([{ kind: "hang" }], { kind: "ok", body: CIRCUIT });
    const started = Date.now();
    const error = await client(0, 60).expressRouteCircuitsGet(REF).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(Error);
    expect(Date.now() - started).toBeLessThan(3000);
  });

  test("a timeout is retried and can succeed on a later attempt", async () => {
    server.scriptScenarios([{ kind: "hang" }, { kind: "ok", body: CIRCUIT }]);
    const result = await client(1, 60).expressRouteCircuitsGet(REF);
    expect(result).toEqual(CIRCUIT);
    expect(server.requests).toHaveLength(2);
  });

  test("an already-aborted caller signal never dispatches a request", async () => {
    const controller = new AbortController();
    controller.abort();
    const hardened = new HardenedExpressRouteCircuitClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    const error = await hardened
      .expressRouteCircuitsGet(REF, { signal: controller.signal })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(server.requests).toHaveLength(0);
  });

  test("aborting mid-flight rejects the pending request", async () => {
    server.scriptScenarios([{ kind: "hang" }], { kind: "ok", body: CIRCUIT });
    const controller = new AbortController();
    const pending = client(0, 4000)
      .expressRouteCircuitsGet(REF, { signal: controller.signal })
      .catch((err: unknown) => err);
    setTimeout(() => controller.abort(), 30);
    const error = await pending;
    expect(error instanceof Error).toBe(true);
  });
});

describe("chaos: malformed payloads", () => {
  test("rejects malformed JSON on a 200 with ApiError", async () => {
    server.scriptScenarios([{ kind: "malformed" }]);
    const error = await client(0).expressRouteCircuitsGet(REF).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.status).toBe(200);
    }
  });

  test("a truncated stream body is surfaced as an error, not silent data", async () => {
    server.scriptScenarios([{ kind: "truncated" }]);
    const error = await client(0).expressRouteCircuitsGet(REF).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
    }
  });

  test("keeps the raw text body of a malformed error response", async () => {
    server.scriptScenarios([{ kind: "malformed", status: 400, text: "<html>bad request" }]);
    const error = await client(0).expressRouteCircuitsGet(REF).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<html>bad request");
    }
  });

  test("an empty 200 body parses to undefined without throwing", async () => {
    server.scriptScenarios([{ kind: "empty", status: 200 }]);
    await expect(client(0).expressRouteCircuitsGet(REF)).resolves.toBeUndefined();
  });

  test("an empty 204 delete body parses to undefined", async () => {
    server.scriptScenarios([{ kind: "empty", status: 204 }]);
    await expect(client(0).expressRouteCircuitsDelete(REF)).resolves.toBeUndefined();
    expect(server.requests[0]?.method).toBe("DELETE");
  });

  test("a JSON null body is preserved as null", async () => {
    server.scriptScenarios([{ kind: "ok", body: null }]);
    await expect(client(0).expressRouteCircuitsGetStats(REF)).resolves.toBeNull();
  });
});
