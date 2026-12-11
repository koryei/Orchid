import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createRefreshableTokenSource } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { ENVIRONMENT, ENV_NAME, RESOURCE_GROUP, SUB_ID } from "./fixtures";
import { createChaosServer } from "./chaos-mock";

const ENV_PARAMS = { resourceGroupName: RESOURCE_GROUP, environmentName: ENV_NAME } as const;

function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve = (_value: T): void => undefined;
  const promise = new Promise<T>((settle) => {
    resolve = settle;
  });
  return { promise, resolve };
}

const tick = (ms = 5): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

describe("oauth refresh race", () => {
  test("concurrent SDK calls share one in-flight refresh", async () => {
    const server = createChaosServer([{ kind: "json", body: ENVIRONMENT }]);
    let refreshes = 0;
    const client = new OrchidClient({
      fetch: server.fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        await tick();
        return `token-${refreshes}`;
      },
    });
    await Promise.all([
      client.environmentsGet(ENV_PARAMS),
      client.environmentsGet(ENV_PARAMS),
      client.environmentsGet(ENV_PARAMS),
    ]);
    expect(refreshes).toBe(1);
    expect(server.calls.map((call) => call.headers.get("Authorization"))).toEqual([
      "Bearer token-1",
      "Bearer token-1",
      "Bearer token-1",
    ]);
  });

  test("a failed refresh is not cached and the next call retries it", async () => {
    const server = createChaosServer([{ kind: "json", body: ENVIRONMENT }]);
    let attempts = 0;
    const client = new OrchidClient({
      fetch: server.fetch,
      subscriptionId: SUB_ID,
      maxRetries: 0,
      accessToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh exploded");
        }
        return "token-2";
      },
    });
    await expect(client.environmentsGet(ENV_PARAMS)).rejects.toThrow("refresh exploded");
    await expect(client.environmentsGet(ENV_PARAMS)).resolves.toEqual(ENVIRONMENT);
    expect(attempts).toBe(2);
    expect(server.calls).toHaveLength(1);
    expect(server.calls[0]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("invalidateToken drops the cached token so the next request refreshes again", async () => {
    const server = createChaosServer([{ kind: "json", body: ENVIRONMENT }]);
    let refreshes = 0;
    const client = new OrchidClient({
      fetch: server.fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.environmentsGet(ENV_PARAMS);
    await client.environmentsGet(ENV_PARAMS);
    expect(refreshes).toBe(1);
    client.invalidateToken();
    await client.environmentsGet(ENV_PARAMS);
    expect(refreshes).toBe(2);
    expect(server.calls.map((call) => call.headers.get("Authorization"))).toEqual([
      "Bearer token-1",
      "Bearer token-1",
      "Bearer token-2",
    ]);
  });

  test("the refreshable token source is single-flight and generation aware", async () => {
    const gate = deferred<void>();
    let refreshes = 0;
    const source = createRefreshableTokenSource(async () => {
      refreshes += 1;
      const issued = refreshes;
      if (issued === 1) {
        await gate.promise;
      }
      return `token-${issued}`;
    });
    const pending = [source(), source(), source()];
    source.invalidate();
    gate.resolve();
    expect(await Promise.all(pending)).toEqual(["token-1", "token-1", "token-1"]);
    expect(refreshes).toBe(1);
    expect(await source()).toBe("token-2");
    expect(refreshes).toBe(2);
  });

  test("a token that resolves after invalidation is never reinstated", async () => {
    const gate = deferred<string>();
    let refreshes = 0;
    const source = createRefreshableTokenSource(async () => {
      refreshes += 1;
      const issued = refreshes;
      if (issued === 1) {
        return await gate.promise;
      }
      return `token-${issued}`;
    });
    const stale = source();
    source.invalidate();
    expect(await source()).toBe("token-2");
    gate.resolve("token-1");
    expect(await stale).toBe("token-1");
    expect(await source()).toBe("token-2");
    expect(refreshes).toBe(2);
  });

  test("a failed refresh through the token source is retried, not cached", async () => {
    let attempts = 0;
    const source = createRefreshableTokenSource(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh exploded");
      }
      return "token-2";
    });
    await expect(source()).rejects.toThrow("refresh exploded");
    expect(await source()).toBe("token-2");
    expect(await source()).toBe("token-2");
    expect(attempts).toBe(2);
  });

  test("a cached token is reused until the source is invalidated", async () => {
    let refreshes = 0;
    const source = createRefreshableTokenSource(async () => {
      refreshes += 1;
      return `token-${refreshes}`;
    });
    expect(await source()).toBe("token-1");
    expect(await source()).toBe("token-1");
    expect(refreshes).toBe(1);
    source.invalidate();
    expect(await source()).toBe("token-2");
  });

  test("a 401 surfaces as ApiError and the MCP error text hides the token", async () => {
    const secret = "raw-oauth-token-value";
    const server = createChaosServer([
      { kind: "json", body: { error: { code: "Unauthorized", message: `bad token ${secret}` } }, status: 401 },
    ]);
    const mcp = createMcpServer(
      new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, accessToken: secret, maxRetries: 0 })
    );
    const result = await mcp.callTool("environments_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      environmentName: ENV_NAME,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(secret);
    expect(result.content[0]?.text.startsWith("401:")).toBe(true);
    const direct = await new OrchidClient({
      fetch: server.fetch,
      subscriptionId: SUB_ID,
      accessToken: secret,
      maxRetries: 0,
    })
      .environmentsGet(ENV_PARAMS)
      .catch((caught: unknown) => caught);
    expect(direct instanceof ApiError).toBe(true);
  });
});
