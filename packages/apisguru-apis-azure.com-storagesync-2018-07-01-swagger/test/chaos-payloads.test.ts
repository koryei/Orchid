import { afterAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  StorageSyncClient,
  type OperationResult,
  type ScopeParams,
  type StorageSyncService,
} from "../src/client";
import { createMcpServer } from "../src/mcp";
import { type ChaosServer, emptyStep, startChaosServer, stopChaosServers } from "./chaos-server";

afterAll(() => {
  stopChaosServers();
});

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "payload-resource-group";
const SERVICE = "payload-storage-sync-service";
const SYNC_GROUP = "payload-sync-group";

const scope: ScopeParams = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: RESOURCE_GROUP,
  storageSyncServiceName: SERVICE,
};

function clientFor(server: ChaosServer, overrides: Record<string, unknown> = {}): StorageSyncClient {
  return new StorageSyncClient({
    baseUrl: server.baseUrl,
    baseDelayMs: 1,
    maxRetries: 2,
    ...overrides,
  });
}

describe("chaos: malformed and empty payloads", () => {
  test("truncated JSON on a 200 is a hard error", async () => {
    const server = startChaosServer([{ status: 200, body: '{"value":[{"name":' }]);
    const error = await clientFor(server, { maxRetries: 0 })
      .listSyncGroups(scope)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
    }
  });

  test("malformed JSON on an error status is preserved as text", async () => {
    const server = startChaosServer([{ status: 400, body: "<html>bad request</html>" }]);
    const error = await clientFor(server, { maxRetries: 0 })
      .listSyncGroups(scope)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<html>bad request</html>");
    }
  });

  test("empty 204 resolves to an undefined body for data calls", async () => {
    const server = startChaosServer([emptyStep()]);
    const result = await clientFor(server).getSyncGroup(scope, SYNC_GROUP);
    expect(result).toBeUndefined();
    expect(server.requests[0]?.method).toBe("GET");
  });

  test("empty 204 on a create falls back to an operation receipt", async () => {
    const server = startChaosServer([
      emptyStep(204, { "Azure-AsyncOperation": "/operations/op-1" }),
    ]);
    const result = await clientFor(server).createStorageSyncService(scope, { location: "WestUS" });
    const receipt = result as OperationResult<StorageSyncService>;
    expect(receipt.status).toBe(204);
    expect(receipt.azureAsyncOperation).toBe("/operations/op-1");
  });

  test("empty 202 on a delete keeps status, Retry-After and Location", async () => {
    const server = startChaosServer([
      emptyStep(202, { "Retry-After": "3", Location: "/operationresults/1" }),
    ]);
    const result = await clientFor(server).deleteStorageSyncService(scope);
    expect(result.status).toBe(202);
    expect(result.retryAfter).toBe("3");
    expect(result.location).toBe("/operationresults/1");
  });

  test("a JSON null body does not crash the client", async () => {
    const server = startChaosServer([
      { status: 200, body: "null", headers: { "Content-Type": "application/json" } },
    ]);
    const result = await clientFor(server).listWorkflows(scope);
    expect(result).toBeNull();
  });

  test("MCP tool reports malformed JSON as an error result", async () => {
    const server = startChaosServer([{ status: 200, body: "{oops" }]);
    const mcp = createMcpServer(clientFor(server, { maxRetries: 0 }));
    const result = await mcp.callTool("sync_groups_get", { ...scope, syncGroupName: SYNC_GROUP });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });
});
