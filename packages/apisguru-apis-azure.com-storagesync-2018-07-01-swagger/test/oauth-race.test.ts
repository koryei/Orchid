import { afterAll, describe, expect, test } from "bun:test";
import { ApiError, type ScopeParams } from "../src/client";
import { createHardenedClient } from "../src/hardened";
import { createMcpServer } from "../src/mcp";
import { jsonStep, scriptedFetch, startChaosServer, stopChaosServers } from "./chaos-server";

afterAll(() => {
  stopChaosServers();
});

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "oauth-resource-group";
const SERVICE = "oauth-storage-sync-service";
const SYNC_GROUP = "oauth-sync-group";

const scope: ScopeParams = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: RESOURCE_GROUP,
  storageSyncServiceName: SERVICE,
};

const PAYLOAD = { value: [] };

function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve: () => void = () => undefined;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe("chaos: OAuth refresh races", () => {
  test("six concurrent 401s share exactly one single-flight refresh", async () => {
    const gate = deferred();
    let issued = 0;
    const transport = scriptedFetch([
      jsonStep({ message: "expired" }, 401),
      jsonStep({ message: "expired" }, 401),
      jsonStep({ message: "expired" }, 401),
      jsonStep({ message: "expired" }, 401),
      jsonStep({ message: "expired" }, 401),
      jsonStep({ message: "expired" }, 401),
      jsonStep(PAYLOAD),
    ]);
    const client = createHardenedClient({
      fetch: transport.fetch,
      token: "stale-token",
      maxRetries: 0,
      refreshToken: async () => {
        issued += 1;
        await gate.promise;
        return "fresh-token";
      },
    });

    const pending = Promise.all([
      client.listSyncGroups(scope),
      client.listWorkflows(scope),
      client.listCloudEndpoints(scope, SYNC_GROUP),
      client.listServerEndpoints(scope, SYNC_GROUP),
      client.listRegisteredServers(scope),
      client.getSyncGroup(scope, SYNC_GROUP),
    ]);
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 10);
    });
    gate.resolve();
    const results = await pending;

    expect(results).toHaveLength(6);
    expect(issued).toBe(1);
    expect(client.refreshCount).toBe(1);
    const retried = transport.calls.filter(
      (call) => call.headers.get("Authorization") === "Bearer fresh-token"
    );
    expect(retried).toHaveLength(6);
  });

  test("a refreshed token is reused by later calls without a second refresh", async () => {
    let issued = 0;
    const transport = scriptedFetch([
      jsonStep({ message: "expired" }, 401),
      jsonStep(PAYLOAD),
      jsonStep(PAYLOAD),
    ]);
    const client = createHardenedClient({
      fetch: transport.fetch,
      token: "stale-token",
      maxRetries: 0,
      refreshToken: async () => {
        issued += 1;
        return `fresh-${issued}`;
      },
    });

    await client.listSyncGroups(scope);
    await client.listSyncGroups(scope);

    expect(issued).toBe(1);
    expect(transport.calls.map((call) => call.headers.get("Authorization"))).toEqual([
      "Bearer stale-token",
      "Bearer fresh-1",
      "Bearer fresh-1",
    ]);
  });

  test("a 401 without a refresh handler surfaces ApiError and does not loop", async () => {
    const transport = scriptedFetch([jsonStep({ message: "no token" }, 401)]);
    const client = createHardenedClient({ fetch: transport.fetch, maxRetries: 0 });
    const error = await client.listSyncGroups(scope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
    }
    expect(transport.calls).toHaveLength(1);
  });

  test("a failed refresh resets single-flight so the next call can retry it", async () => {
    const transport = scriptedFetch([jsonStep({ message: "expired" }, 401)]);
    let attempts = 0;
    const seen: string[] = [];
    const client = createHardenedClient({
      fetch: transport.fetch,
      token: "stale-token",
      maxRetries: 0,
      refreshToken: async () => {
        attempts += 1;
        seen.push("attempt");
        if (attempts === 1) {
          throw new Error("refresh endpoint unavailable");
        }
        return "fresh-token";
      },
    });

    const first = await client.listSyncGroups(scope).catch((err: unknown) => err);
    expect(first instanceof Error).toBe(true);
    expect((first as Error).message).toContain("refresh endpoint unavailable");
    expect(client.refreshCount).toBe(1);

    await client.listSyncGroups(scope).catch((err: unknown) => err);
    expect(client.refreshCount).toBe(2);
    expect(seen).toHaveLength(2);
  });

  test("refresh failures never echo the stale token", async () => {
    const secret = "stale-token-value-9f8e7d";
    const transport = scriptedFetch([jsonStep({ message: "expired" }, 401)]);
    const client = createHardenedClient({
      fetch: transport.fetch,
      token: secret,
      maxRetries: 0,
      refreshToken: async () => {
        throw new Error(`cannot refresh ${secret}`);
      },
    });
    const error = await client.listSyncGroups(scope).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).message).not.toContain(secret);
    expect((error as Error).message).toContain("[redacted]");
  });

  test("a CRLF-poisoned refreshed token is refused before it reaches the wire", async () => {
    const transport = scriptedFetch([jsonStep({ message: "expired" }, 401), jsonStep(PAYLOAD)]);
    const client = createHardenedClient({
      fetch: transport.fetch,
      token: "stale-token",
      maxRetries: 0,
      refreshToken: async () => "fresh\r\nX-Injected: 1",
    });
    const error = await client.listSyncGroups(scope).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).message).toContain("CRLF");
    expect(transport.calls).toHaveLength(1);
  });

  test("a retry that is rejected again surfaces the second 401", async () => {
    const transport = scriptedFetch([jsonStep({ message: "expired" }, 401)]);
    const client = createHardenedClient({
      fetch: transport.fetch,
      token: "stale-token",
      maxRetries: 0,
      refreshToken: async () => "still-bad-token",
    });
    const error = await client.listSyncGroups(scope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
    }
    expect(transport.calls).toHaveLength(2);
    expect(transport.calls[1]?.headers.get("Authorization")).toBe("Bearer still-bad-token");
  });

  test("a real HTTP 401 then 200 performs one refresh over the wire", async () => {
    const server = startChaosServer([
      jsonStep({ message: "expired" }, 401),
      jsonStep(PAYLOAD),
    ]);
    const client = createHardenedClient({
      baseUrl: server.baseUrl,
      token: "stale-token",
      maxRetries: 0,
      refreshToken: async () => "fresh-token",
    });
    const result = await client.listSyncGroups(scope);
    expect(result).toEqual(PAYLOAD);
    expect(client.refreshCount).toBe(1);
    expect(server.hits).toBe(2);
    expect(server.requests[1]?.headers.get("authorization")).toBe("Bearer fresh-token");
  });

  test("MCP tool calls share the same single-flight refresh", async () => {
    let issued = 0;
    const transport = scriptedFetch([jsonStep({ message: "expired" }, 401), jsonStep(PAYLOAD)]);
    const client = createHardenedClient({
      fetch: transport.fetch,
      token: "stale-token",
      maxRetries: 0,
      refreshToken: async () => {
        issued += 1;
        return "fresh-token";
      },
    });
    const server = createMcpServer(client);
    const result = await server.callTool("sync_groups_get", { ...scope, syncGroupName: SYNC_GROUP });
    expect(result.isError).toBeUndefined();
    expect(issued).toBe(1);
    expect(transport.calls[1]?.headers.get("Authorization")).toBe("Bearer fresh-token");
  });
});
