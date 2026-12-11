import { afterEach, describe, expect, test } from "bun:test";
import { WorklinkApiError, WorklinkClient, type JsonObject } from "../src/client";
import { startChaosServer, type ChaosHandle, type ChaosStep } from "./chaos-server";

const FLEET_ARN = "arn:aws:worklink:us-east-1:123456789012:fleet/abcdef0123456789";

const handles: ChaosHandle[] = [];

function serve(steps: ChaosStep[], fallback: ChaosStep = {}): ChaosHandle {
  const handle = startChaosServer(steps, fallback);
  handles.push(handle);
  return handle;
}

function clientFor(
  handle: ChaosHandle,
  overrides: Partial<{ maxRetries: number; timeoutMs: number }> = {}
): WorklinkClient {
  return new WorklinkClient({
    baseUrl: handle.baseUrl,
    maxRetries: overrides.maxRetries ?? 2,
    timeoutMs: overrides.timeoutMs ?? 2000,
  });
}

function sentBody(body: string | undefined): JsonObject {
  return JSON.parse(body ?? "{}") as JsonObject;
}

afterEach(() => {
  while (handles.length > 0) {
    handles.pop()?.stop();
  }
});

describe("chaos: stateful request shaping", () => {
  test("untagResource keeps the fragment selector and repeats array params", async () => {
    const server = serve([{ body: "{}" }]);
    const client = clientFor(server);
    const arn = encodeURIComponent(FLEET_ARN);
    expect(client.operationPath("UntagResource", { ResourceArn: FLEET_ARN }, { tagKeys: ["team", "env"] })).toBe(
      `/tags/${arn}?tagKeys=team&tagKeys=env#tagKeys`
    );
    await client.untagResource(FLEET_ARN, ["team", "env"]);
    const call = server.calls[0];
    expect(call?.method).toBe("DELETE");
    expect(call?.path).toBe(`/tags/${arn}?tagKeys=team&tagKeys=env`);
  });

  test("the JSON body round-trips through the stateful mock", async () => {
    const server = serve([{ body: "{}" }]);
    await clientFor(server).updateCompanyNetworkConfiguration({
      FleetArn: FLEET_ARN,
      VpcId: "vpc-12345678",
      SubnetIds: ["subnet-12345678"],
      SecurityGroupIds: ["sg-12345678"],
    });
    const body = sentBody(server.calls[0]?.body);
    expect(body.VpcId).toBe("vpc-12345678");
    expect(body.SubnetIds).toEqual(["subnet-12345678"]);
    expect(server.calls[0]?.contentType).toBe("application/json");
  });

  test("each retry re-sends the same method, path and body", async () => {
    const server = serve([
      { status: 503, body: "{}" },
      { status: 503, body: "{}" },
      { body: "{}" },
    ]);
    await clientFor(server, { maxRetries: 2 }).createFleet({ FleetName: "acme-fleet" });
    expect(server.calls).toHaveLength(3);
    const paths = new Set(server.calls.map((call) => `${call.method} ${call.path}`));
    expect(paths.size).toBe(1);
    const bodies = new Set(server.calls.map((call) => call.body));
    expect(bodies.size).toBe(1);
  });

  test("a retried request after 429 carries the auth header every attempt", async () => {
    const server = serve([
      { status: 429, body: "{}", headers: { "Retry-After": "0" } },
      { body: "{}" },
    ]);
    const client = new WorklinkClient({
      baseUrl: server.baseUrl,
      maxRetries: 1,
      credentials: { get: async () => "Bearer chaos-token" },
    });
    await client.deleteFleet({ FleetArn: FLEET_ARN });
    expect(server.calls).toHaveLength(2);
    for (const call of server.calls) {
      expect(call.authorization).toBe("Bearer chaos-token");
    }
  });
});
