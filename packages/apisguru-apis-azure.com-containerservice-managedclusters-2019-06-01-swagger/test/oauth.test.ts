import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const CLUSTER_BASE = { subscriptionId: "subid1", resourceGroupName: "rg1", resourceName: "clustername1" };

interface Recorded {
  authorization: string | null;
  path: string;
}

function recorder(handler: (call: number) => Response = () => json({ value: [] })): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      authorization: new Headers(init?.headers).get("Authorization"),
      path: new URL(String(input)).pathname,
    });
    return handler(calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe("OAuth refresh races", () => {
  test("16 concurrent requests share exactly one refresh", async () => {
    let refreshes = 0;
    const { fetch, calls } = recorder();
    const client = new OrchidClient({
      fetch,
      accessTokenProvider: async () => {
        refreshes += 1;
        await delay(10);
        return `token-${refreshes}`;
      },
    });
    const results = await Promise.all(Array.from({ length: 16 }, () => client.operationsList()));
    expect(results).toHaveLength(16);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(16);
    for (const call of calls) {
      expect(call.authorization).toBe("Bearer token-1");
    }
  });

  test("a retried request reuses the token from the first refresh", async () => {
    let refreshes = 0;
    const { fetch, calls } = recorder((call) => (call === 1 ? json({ message: "slow" }, 429) : json({ value: [] })));
    const client = new OrchidClient({
      fetch,
      maxRetries: 2,
      baseDelayMs: 1,
      accessTokenProvider: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.operationsList();
    expect(calls).toHaveLength(2);
    expect(refreshes).toBe(2);
    expect(calls[1]?.authorization).toBe("Bearer token-2");
  });

  test("refreshes are serialized, never overlapping", async () => {
    let active = 0;
    let maxActive = 0;
    let refreshes = 0;
    const { fetch } = recorder();
    const client = new OrchidClient({
      fetch,
      accessTokenProvider: async () => {
        active += 1;
        maxActive = Math.max(maxActive, active);
        refreshes += 1;
        await delay(5);
        active -= 1;
        return `token-${refreshes}`;
      },
    });
    await Promise.all([client.operationsList(), client.operationsList()]);
    await Promise.all([client.operationsList(), client.operationsList()]);
    expect(maxActive).toBe(1);
    expect(refreshes).toBe(2);
  });

  test("a rejected refresh is not cached and the next call retries it", async () => {
    let attempts = 0;
    const { fetch } = recorder();
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      accessTokenProvider: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh exploded");
        }
        return "recovered";
      },
    });
    await expect(client.operationsList()).rejects.toThrow("refresh exploded");
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(attempts).toBe(2);
  });

  test("concurrent waiters all observe a shared refresh failure", async () => {
    let attempts = 0;
    const { fetch, calls } = recorder();
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      accessTokenProvider: async () => {
        attempts += 1;
        await delay(5);
        throw new Error("identity provider unavailable");
      },
    });
    const settled = await Promise.allSettled([
      client.operationsList(),
      client.operationsList(),
      client.operationsList(),
    ]);
    expect(settled.every((entry) => entry.status === "rejected")).toBe(true);
    expect(attempts).toBe(1);
    expect(calls).toHaveLength(0);
  });

  test("an empty provider token sends no Authorization header", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch, accessTokenProvider: async () => "" });
    await client.operationsList();
    expect(calls[0]?.authorization).toBeNull();
  });

  test("a static access token wins when no provider is configured", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch, accessToken: "static-token" });
    await client.operationsList();
    expect(calls[0]?.authorization).toBe("Bearer static-token");
  });

  test("a token containing CRLF is rejected before any request", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch, accessTokenProvider: async () => "tok\r\nX-Evil: 1" });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("a provider error message never leaks into the MCP result unredacted", async () => {
    const { fetch } = recorder();
    const server = createMcpServer(
      new OrchidClient({
        fetch,
        maxRetries: 0,
        accessTokenProvider: async () => {
          throw new Error("refresh failed for Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl");
        },
      })
    );
    const result = await server.callTool("managed_clusters_get", CLUSTER_BASE);
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text).not.toContain("eyJhbGciOiJIUzI1NiJ9");
    expect(text).toContain("[redacted]");
  });

  test("MCP tools share one refresh across parallel tool calls", async () => {
    let refreshes = 0;
    const { fetch } = recorder();
    const server = createMcpServer(
      new OrchidClient({
        fetch,
        accessTokenProvider: async () => {
          refreshes += 1;
          await delay(5);
          return `token-${refreshes}`;
        },
      })
    );
    const results = await Promise.all([
      server.callTool("managed_clusters_get", CLUSTER_BASE),
      server.callTool("agent_pools_list", CLUSTER_BASE),
      server.callTool("managed_clusters_get_upgrade_profile", CLUSTER_BASE),
    ]);
    expect(results.every((entry) => entry.isError === undefined)).toBe(true);
    expect(refreshes).toBe(1);
  });

  test("an ApiError from a refresh race keeps its status and redacts the token", async () => {
    const token = "race-secret-token";
    const { fetch } = recorder(() => json({ error: "denied" }, 401));
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      accessTokenProvider: async () => token,
    });
    const error: unknown = await client.managedClustersGet(CLUSTER_BASE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
      expect(error.message).not.toContain(token);
    }
  });
});
