import { afterEach, describe, expect, test } from "bun:test";
import { ApiError } from "../src/client";
import { createMcpServer } from "../src/mcp";
import {
  type MockServer,
  clientFor,
  containerParams,
  failure,
  json,
  sleep,
  startMock,
  vaultParams,
} from "./mock-server";

const servers: MockServer[] = [];

afterEach(() => {
  while (servers.length > 0) {
    servers.pop()?.stop();
  }
});

function mock(handler: Parameters<typeof startMock>[0]): MockServer {
  const server = startMock(handler);
  servers.push(server);
  return server;
}

const itemParams = { ...containerParams, protectedItemName: "iaasvmprotecteditem;vm1" };

/** Server that rejects every request bearing the stale token. */
function expiringServer(stale: string): MockServer {
  return mock((request) =>
    request.headers.get("Authorization") === `Bearer ${stale}` ? json({ message: "expired" }, 401) : json({ value: [] })
  );
}

describe("oauth: single-flight refresh", () => {
  test("performs exactly one refresh for a burst of concurrent 401s", async () => {
    const server = expiringServer("stale-token");
    let refreshCalls = 0;
    const client = clientFor(server, {
      token: "stale-token",
      maxRetries: 3,
      baseDelayMs: 1,
      refreshToken: async (): Promise<string> => {
        refreshCalls += 1;
        await sleep(20);
        return "fresh-token";
      },
    });
    const results = await Promise.all([
      client.backupPoliciesList(vaultParams),
      client.backupEnginesList(vaultParams),
      client.backupUsageSummariesList(vaultParams),
      client.backupProtectableItemsList(vaultParams),
      client.backupProtectionContainersList(vaultParams),
    ]);
    expect(results).toHaveLength(5);
    expect(refreshCalls).toBe(1);
    expect(server.calls.filter((call) => call.authorization === "Bearer stale-token")).toHaveLength(5);
    expect(server.calls.filter((call) => call.authorization === "Bearer fresh-token")).toHaveLength(5);
  });

  test("shares one refresh across MCP tool calls racing on the same stale token", async () => {
    const server = expiringServer("stale-token");
    let refreshCalls = 0;
    const mcp = createMcpServer(
      clientFor(server, {
        token: "stale-token",
        maxRetries: 3,
        baseDelayMs: 1,
        refreshToken: async (): Promise<string> => {
          refreshCalls += 1;
          await sleep(15);
          return "fresh-token";
        },
      })
    );
    const results = await Promise.all([
      mcp.callTool("backupPolicies_list", vaultParams),
      mcp.callTool("backupEngines_list", vaultParams),
      mcp.callTool("securityPINs_get", vaultParams),
      mcp.callTool("backupResourceVaultConfigs_get", vaultParams),
    ]);
    expect(results.every((result) => result.isError === undefined)).toBe(true);
    expect(refreshCalls).toBe(1);
  });

  test("refreshes at most once per request and surfaces a persistent 401", async () => {
    const server = mock(() => json({ message: "expired" }, 401));
    let refreshCalls = 0;
    const client = clientFor(server, {
      token: "token-1",
      maxRetries: 4,
      baseDelayMs: 1,
      refreshToken: async (): Promise<string> => {
        refreshCalls += 1;
        return `token-${refreshCalls + 1}`;
      },
    });
    const error = await failure(client.backupPoliciesList(vaultParams));
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
    }
    expect(refreshCalls).toBe(1);
    expect(server.calls).toHaveLength(2);
    expect(server.calls[1]?.authorization).toBe("Bearer token-2");
  });

  test("surfaces a refresh failure as a 401 ApiError without leaking the stale token", async () => {
    const server = expiringServer("stale-secret");
    const client = clientFor(server, {
      token: "stale-secret",
      maxRetries: 2,
      baseDelayMs: 1,
      refreshToken: async (): Promise<string> => {
        throw new Error("refresh endpoint unavailable");
      },
    });
    const error = await failure(client.backupPoliciesList(vaultParams));
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
      expect(error.message).not.toContain("stale-secret");
    }
    expect(server.calls.every((call) => call.authorization === "Bearer stale-secret")).toBe(true);
  });

  test("does not refresh when no refresh callback is configured", async () => {
    const server = mock(() => json({ message: "expired" }, 401));
    const client = clientFor(server, { token: "stale-token", maxRetries: 3, baseDelayMs: 1 });
    const error = await failure(client.backupPoliciesList(vaultParams));
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
    }
    expect(server.calls).toHaveLength(1);
  });

  test("does not refresh when the retry budget is already exhausted", async () => {
    const server = expiringServer("stale-token");
    let refreshCalls = 0;
    const client = clientFor(server, {
      token: "stale-token",
      maxRetries: 0,
      baseDelayMs: 1,
      refreshToken: async (): Promise<string> => {
        refreshCalls += 1;
        return "fresh-token";
      },
    });
    const error = await failure(client.backupPoliciesList(vaultParams));
    expect(error instanceof ApiError).toBe(true);
    expect(refreshCalls).toBe(0);
  });

  test("never sends a refreshed token carrying CRLF", async () => {
    const server = expiringServer("stale-token");
    const client = clientFor(server, {
      token: "stale-token",
      maxRetries: 2,
      baseDelayMs: 1,
      refreshToken: async (): Promise<string> => "fresh\r\nX-Injected: 1",
    });
    const error = await failure(client.backupPoliciesList(vaultParams));
    expect(error instanceof ApiError).toBe(true);
    expect(server.calls.every((call) => call.authorization === "Bearer stale-token")).toBe(true);
  });
});

describe("oauth: stateful mock fidelity", () => {
  test("mock server records the method and path of every request", async () => {
    const server = mock(() => json({ value: [] }));
    const client = clientFor(server);
    await client.recoveryPointsList({ ...itemParams, filter: "startDate eq '2020-01-01'" });
    expect(server.calls).toHaveLength(1);
    expect(server.calls[0]?.method).toBe("GET");
    expect(server.calls[0]?.path).toContain("/recoveryPoints");
    expect(new URL(server.calls[0]?.url ?? "http://127.0.0.1").searchParams.get("$filter")).toBe(
      "startDate eq '2020-01-01'"
    );
  });

  test("keeps the api-version query on every retried attempt", async () => {
    const server = mock((_request, call) =>
      call === 1 ? json({ message: "throttled" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = clientFor(server, { maxRetries: 2, baseDelayMs: 1 });
    await client.backupPoliciesList(vaultParams);
    expect(server.calls).toHaveLength(2);
    for (const call of server.calls) {
      expect(new URL(call.url).searchParams.get("api-version")).toBe("2016-12-01");
      expect(call.method).toBe("GET");
    }
  });

  test("retries a 503 that clears after two attempts while a 401 refresh happens in between", async () => {
    const server = mock((request, call) => {
      if (request.headers.get("Authorization") === "Bearer stale-token") {
        return json({ message: "expired" }, 401);
      }
      if (call <= 3) {
        return json({ message: "unavailable" }, 503);
      }
      return json({ value: [{ name: "engine" }] });
    });
    let refreshCalls = 0;
    const client = clientFor(server, {
      token: "stale-token",
      maxRetries: 4,
      baseDelayMs: 1,
      refreshToken: async (): Promise<string> => {
        refreshCalls += 1;
        return "fresh-token";
      },
    });
    const result = await client.backupEnginesList(vaultParams);
    expect(result.value?.[0]?.name).toBe("engine");
    expect(refreshCalls).toBe(1);
  });

  test("keeps a 202 accepted result from a stateful async operation", async () => {
    const server = mock(() => new Response("", { status: 202, headers: { Location: "/operationResults/op-9" } }));
    const client = clientFor(server);
    const accepted = await client.restoresTrigger(
      { ...itemParams, recoveryPointId: "point-1" },
      { properties: { objectType: "IaasVMRestoreRequest" } }
    );
    expect(accepted.status).toBe(202);
    expect(accepted.location).toBe("/operationResults/op-9");
    expect(accepted.retryAfter).toBeUndefined();
  });
});
