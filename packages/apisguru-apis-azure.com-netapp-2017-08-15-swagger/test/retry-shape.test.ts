/**
 * Retry-shape chaos checks: what actually goes over the wire when the
 * transport replays a request after a transient failure.
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { NetAppClient } from "../src/client";
import { ChaosServer, failure, ok } from "./mock-server";

const SCOPE = {
  subscriptionId: "11111111-2222-3333-4444-555555555555",
  resourceGroupName: "rg-netapp",
  accountName: "account1",
};

let server: ChaosServer;

beforeEach(() => {
  server = new ChaosServer().start();
});

afterEach(() => {
  server.stop();
});

describe("chaos: request shape under retries", () => {
  test("api-version is present on every retried attempt", async () => {
    server.script([failure(503), failure(504), ok({ value: [] })]);
    const sdk = new NetAppClient({ fetch: server.fetch(), baseDelayMs: 1, maxRetries: 2 });
    await sdk.listVolumes({ ...SCOPE, poolName: "pool1" });
    expect(server.hits).toBe(3);
    for (const request of server.requests) {
      expect(request.search).toContain("api-version=2017-08-15");
    }
  });

  test("path parameters are percent-encoded on the wire", async () => {
    server.script([ok({ location: "eastus", properties: {} })]);
    const sdk = new NetAppClient({ fetch: server.fetch() });
    await sdk.getAccount({ ...SCOPE, accountName: "my account" });
    expect(server.requests[0]?.path).toContain("my%20account");
  });

  test("retries reuse the valid bearer token without extra refreshes", async () => {
    server.script([failure(503), ok({ value: [] })]);
    let issued = 0;
    const sdk = new NetAppClient({
      fetch: server.fetch(),
      baseDelayMs: 1,
      maxRetries: 1,
      token: "static-token",
      refreshToken: async () => {
        issued += 1;
        return "rotated-token";
      },
    });
    await sdk.listOperations();
    expect(issued).toBe(0);
    expect(server.requests.map((request) => request.headers["authorization"])).toEqual([
      "Bearer static-token",
      "Bearer static-token",
    ]);
  });

  test("request bodies are forwarded unchanged on retries", async () => {
    server.script([failure(502), ok({ location: "eastus", properties: {} })]);
    const body = { tags: { env: "chaos" }, properties: { usageThreshold: 107_374_182_400 } };
    const sdk = new NetAppClient({ fetch: server.fetch(), baseDelayMs: 1, maxRetries: 1 });
    await sdk.updateVolume({ ...SCOPE, poolName: "pool1", volumeName: "vol1" }, body);
    expect(server.requests).toHaveLength(2);
    expect(JSON.parse(server.requests[1]?.body ?? "{}")).toEqual(body);
  });
});
