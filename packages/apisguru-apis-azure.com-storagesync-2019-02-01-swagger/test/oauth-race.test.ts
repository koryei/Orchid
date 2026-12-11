import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { startChaosServer, type ChaosServer } from "./support/chaos-server";

const SUB = "s1";
const RG = "rg1";
const SVC = "svc1";
const SG = "sg1";

let server: ChaosServer;

beforeAll(() => {
  server = startChaosServer();
});

afterAll(() => {
  server.stop();
});

beforeEach(() => {
  server.reset();
});

function client(options: {
  token?: string;
  tokenProvider?: () => Promise<string> | string;
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}): OrchidClient {
  return new OrchidClient({
    baseUrl: server.baseUrl,
    fetch: (input, init) => fetch(input, init),
    baseDelayMs: 1,
    maxRetries: 2,
    ...options,
  });
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function failure(promise: Promise<unknown>): Promise<Error> {
  try {
    await promise;
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error));
  }
  throw new Error("expected the request to fail");
}

describe("OAuth: single-flight refresh", () => {
  test("coalesces ten concurrent callers into one token request", async () => {
    server.route("/providers/Microsoft.StorageSync/operations", [{ kind: "json", body: { value: [] } }]);
    let refreshes = 0;
    const shared = client({
      tokenProvider: async () => {
        refreshes += 1;
        await delay(10);
        return `token-${refreshes}`;
      },
    });
    await Promise.all(Array.from({ length: 10 }, () => shared.operationsList()));
    expect(refreshes).toBe(1);
    expect(server.hits).toHaveLength(10);
    expect(new Set(server.hits.map((hit) => hit.authorization)).size).toBe(1);
    expect(server.hits[0]?.authorization).toBe("Bearer token-1");
  });

  test("shares the in-flight promise instead of starting a second refresh", async () => {
    server.route("/providers/Microsoft.StorageSync/operations", [{ kind: "json", body: { value: [] } }]);
    let refreshes = 0;
    const shared = client({
      tokenProvider: async () => {
        refreshes += 1;
        await delay(5);
        return "shared-token";
      },
    });
    const first = shared.operationsList();
    const second = shared.operationsList();
    await Promise.all([first, second]);
    expect(refreshes).toBe(1);
  });

  test("a failed refresh rejects every waiter and a later call retries it", async () => {
    server.route("/providers/Microsoft.StorageSync/operations", [{ kind: "json", body: { value: [] } }]);
    let refreshes = 0;
    const shared = client({
      maxRetries: 0,
      tokenProvider: async () => {
        refreshes += 1;
        if (refreshes === 1) {
          throw new Error("token endpoint down");
        }
        return "recovered-token";
      },
    });
    const errors = await Promise.all([
      failure(shared.operationsList()),
      failure(shared.operationsList()),
    ]);
    for (const error of errors) {
      expect(error.message).toContain("token endpoint down");
    }
    expect(refreshes).toBe(1);
    await shared.operationsList();
    expect(refreshes).toBe(2);
    expect(server.hits[0]?.authorization).toBe("Bearer recovered-token");
  });

  test("synchronous providers are supported", async () => {
    server.route("/providers/Microsoft.StorageSync/operations", [{ kind: "json", body: { value: [] } }]);
    const shared = client({ tokenProvider: () => "sync-token" });
    await shared.operationsList();
    expect(server.hits[0]?.authorization).toBe("Bearer sync-token");
  });
});

describe("OAuth: 401 refresh races", () => {
  test("refreshes once when eight concurrent callers hit an expired token", async () => {
    server.route("/providers/Microsoft.StorageSync/operations", [{ kind: "authGate" }]);
    let refreshes = 0;
    server.accept("token-1");
    const shared = client({
      tokenProvider: async () => {
        refreshes += 1;
        await delay(5);
        const token = `token-${refreshes}`;
        server.accept(token);
        return token;
      },
    });
    await Promise.all(Array.from({ length: 8 }, () => shared.operationsList()));
    expect(refreshes).toBe(1);
    const rejected = server.hits.filter((hit) => hit.authorization === "Bearer token-2");
    expect(rejected).toHaveLength(0);
  });

  test("retries with the new token after a 401 and succeeds", async () => {
    server.route("/providers/Microsoft.StorageSync/operations", [{ kind: "authGate" }]);
    let refreshes = 0;
    const shared = client({
      token: "stale-token",
      tokenProvider: () => {
        refreshes += 1;
        const token = `rotated-${refreshes}`;
        server.accept(token);
        return token;
      },
    });
    const result = await shared.operationsList();
    expect(result.value).toEqual([]);
    expect(refreshes).toBe(1);
    expect(server.hits).toHaveLength(2);
    expect(server.hits[0]?.authorization).toBe("Bearer stale-token");
    expect(server.hits[1]?.authorization).toBe("Bearer rotated-1");
  });

  test("gives up with ApiError when the token endpoint keeps returning stale tokens", async () => {
    server.route("/providers/Microsoft.StorageSync/operations", [{ kind: "authGate" }]);
    let refreshes = 0;
    const shared = client({
      maxRetries: 1,
      tokenProvider: () => {
        refreshes += 1;
        return "always-stale";
      },
    });
    const error = await failure(shared.operationsList());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
    }
    expect(refreshes).toBe(2);
  });

  test("does not refresh on 401 when no token provider is configured", async () => {
    server.route("/providers/Microsoft.StorageSync/operations", [{ kind: "authGate" }]);
    const error = await failure(client({}).operationsList());
    expect(error instanceof ApiError).toBe(true);
    expect(server.hits).toHaveLength(1);
  });

  test("a slow refresh never leaks an old token to a waiting caller", async () => {
    server.route("/providers/Microsoft.StorageSync/operations", [{ kind: "authGate" }]);
    let refreshes = 0;
    const shared = client({
      tokenProvider: async () => {
        refreshes += 1;
        await delay(15);
        const token = `slow-${refreshes}`;
        server.accept(token);
        return token;
      },
    });
    const results = await Promise.all([shared.operationsList(), shared.operationsList()]);
    expect(results).toHaveLength(2);
    const used = new Set(server.hits.map((hit) => hit.authorization));
    expect(used.has("Bearer slow-1")).toBe(true);
    expect(used.has(null)).toBe(false);
  });
});

describe("OAuth: MCP surface resilience", () => {
  test("a token failure is reported as an MCP tool error without the token", async () => {
    server.route("/providers/Microsoft.StorageSync/operations", [{ kind: "authGate" }]);
    const serverTools = createMcpServer(
      client({
        maxRetries: 0,
        tokenProvider: () => "leaky-secret-token",
      })
    );
    const result = await serverTools.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.includes("leaky-secret-token")).toBe(false);
  });

  test("concurrent MCP tool calls share a single refresh", async () => {
    server.route("/storageSyncServices/svc1/syncGroups", [{ kind: "json", body: { value: [] } }]);
    let refreshes = 0;
    const tools = createMcpServer(
      client({
        tokenProvider: async () => {
          refreshes += 1;
          await delay(8);
          return `mcp-token-${refreshes}`;
        },
      })
    );
    const calls = [
      tools.callTool("sync_groups_list_by_storage_sync_service", {
        subscriptionId: SUB,
        resourceGroupName: RG,
        storageSyncServiceName: SVC,
      }),
      tools.callTool("sync_groups_create", {
        subscriptionId: SUB,
        resourceGroupName: RG,
        storageSyncServiceName: SVC,
        syncGroupName: SG,
      }),
      tools.callTool("sync_groups_get", {
        subscriptionId: SUB,
        resourceGroupName: RG,
        storageSyncServiceName: SVC,
        syncGroupName: SG,
      }),
    ];
    const results = await Promise.all(calls);
    expect(results.every((result) => result.isError === undefined)).toBe(true);
    expect(refreshes).toBe(1);
  });
});
