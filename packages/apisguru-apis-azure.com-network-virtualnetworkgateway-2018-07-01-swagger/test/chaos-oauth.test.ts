import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { createTokenSource, guardTools } from "../src/hardened";
import {
  CONNECTION_PATH,
  CONNECTION_PARAMS,
  GATEWAY,
  GATEWAY_PATH,
  delay,
  hitCount,
  hitsFor,
  json,
  makeClient,
  resetChaos,
  route,
  stopServer,
} from "./chaos-support";

beforeEach(() => {
  resetChaos();
});

afterAll(() => {
  stopServer();
});

/** Counts provider calls and resolves after `ms` with a unique token. */
function countingProvider(ms = 5): { provider: () => Promise<string>; calls: () => number } {
  let calls = 0;
  return {
    provider: async () => {
      calls += 1;
      await delay(ms);
      return `token-${calls}`;
    },
    calls: () => calls,
  };
}

describe("chaos: OAuth refresh races", () => {
  test("a burst of 20 concurrent gets collapses into one refresh", async () => {
    const { provider, calls } = countingProvider();
    const source = createTokenSource(provider);
    const tokens = await Promise.all(Array.from({ length: 20 }, () => source.get()));
    expect(new Set(tokens)).toEqual(new Set(["token-1"]));
    expect(calls()).toBe(1);
    expect(source.refreshCount()).toBe(1);
  });

  test("a 429 storm that invalidates repeatedly still uses one refresh per epoch", async () => {
    const { provider, calls } = countingProvider(2);
    const source = createTokenSource(provider);
    const first = await source.get();
    expect(first).toBe("token-1");
    source.invalidate();
    const second = await Promise.all([source.get(), source.get(), source.get()]);
    expect(new Set(second)).toEqual(new Set(["token-2"]));
    expect(calls()).toBe(2);
  });

  test("the cached token is reused while it is still valid", async () => {
    const { provider, calls } = countingProvider();
    const source = createTokenSource(provider);
    await source.get();
    await source.get();
    await source.get();
    expect(calls()).toBe(1);
  });

  test("refresh() forces a new provider call after the cache is cleared", async () => {
    const { provider, calls } = countingProvider();
    const source = createTokenSource(provider);
    expect(await source.get()).toBe("token-1");
    expect(await source.refresh()).toBe("token-2");
    expect(calls()).toBe(2);
  });

  test("a rejected refresh is not cached and the next get retries", async () => {
    let attempt = 0;
    const source = createTokenSource(async () => {
      attempt += 1;
      if (attempt === 1) {
        throw new Error("upstream refresh_token=leak");
      }
      return "token-ok";
    });
    const failure = await source.get().catch((err: unknown) => err);
    expect(failure instanceof Error).toBe(true);
    if (failure instanceof Error) {
      expect(failure.message).toBe("Token refresh failed");
      expect(failure.message).not.toContain("leak");
    }
    expect(await source.get()).toBe("token-ok");
  });

  test("the shared waiters all see the same rejection", async () => {
    const source = createTokenSource(async () => {
      await delay(2);
      throw new Error("boom");
    });
    const results = await Promise.all(
      [source.get(), source.get(), source.get()].map((pending) =>
        pending.then(
          () => "resolved",
          () => "rejected"
        )
      )
    );
    expect(results).toEqual(["rejected", "rejected", "rejected"]);
  });

  test("an empty token from the provider is refused", async () => {
    const source = createTokenSource(async () => "");
    const error = await source.get().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toBe("Token refresh returned an empty token");
    }
  });

  test("invalidating during an in-flight refresh discards the stale token", async () => {
    const source = createTokenSource(async () => {
      await delay(10);
      return "stale-token";
    });
    const pending = source.get();
    source.invalidate();
    const error = await pending.catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toBe("Stale token refresh discarded");
    }
  });

  test("the token is attached to every retried attempt exactly once", async () => {
    route(GATEWAY_PATH, (_request, index) =>
      index === 1 ? json({ message: "slow down" }, 429) : json(GATEWAY)
    );
    const source = createTokenSource(async () => "bearer-abc");
    const token = await source.get();
    await makeClient({ accessToken: token }).virtualNetworkGatewaysGet({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      virtualNetworkGatewayName: "vpngw",
    });
    const attempts = hitsFor(GATEWAY_PATH);
    expect(attempts).toHaveLength(2);
    for (const attempt of attempts) {
      expect(attempt.authorization).toBe("Bearer bearer-abc");
    }
  });
});

describe("chaos: MCP dispatch under failure", () => {
  test("a retryable 503 is retried by the tool handler", async () => {
    route(CONNECTION_PATH, (_request, index) =>
      index === 1 ? json({ message: "unavailable" }, 503) : json({ name: "connS2S" })
    );
    const server = createMcpServer(makeClient());
    const result = await server.callTool("connections_get", CONNECTION_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: "connS2S" }));
    expect(hitCount(CONNECTION_PATH)).toBe(2);
  });

  test("an exhausted retry reports the status prefix", async () => {
    route(CONNECTION_PATH, () => json({ message: "down" }, 503));
    const server = createMcpServer(makeClient({ maxRetries: 0 }));
    const result = await server.callTool("connections_get", CONNECTION_PARAMS);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("a schema-invalid call never reaches the network", async () => {
    route(CONNECTION_PATH, () => json({ name: "connS2S" }));
    const server = createMcpServer(makeClient());
    const result = await server.callTool("connections_get", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
    expect(hitCount(CONNECTION_PATH)).toBe(0);
  });

  test("an unknown tool name is reported without a request", async () => {
    const server = createMcpServer(makeClient());
    const result = await server.callTool("nope_not_a_tool", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unknown tool");
  });

  test("an empty 204 body is rendered as null text", async () => {
    route(CONNECTION_PATH, () => new Response(null, { status: 204 }));
    const server = createMcpServer(makeClient());
    const result = await server.callTool("connections_delete", CONNECTION_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("a hanging tool call is bounded by the client timeout", async () => {
    route(CONNECTION_PATH, async () => {
      await delay(400);
      return json({ name: "connS2S" });
    });
    const server = createMcpServer(makeClient({ timeoutMs: 40, maxRetries: 0 }));
    const started = Date.now();
    const result = await server.callTool("connections_get", CONNECTION_PARAMS);
    expect(result.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(350);
  });

  test("the guarded catalogue refuses a hostile input before dispatch", async () => {
    const guarded = guardTools(createMcpServer(makeClient()).tools);
    const entry = guarded.find((candidate) => candidate.name === "connections_get");
    if (!entry) {
      throw new Error("connections_get tool missing");
    }
    const hostile = JSON.parse('{"subscriptionId":"sub","__proto__":{"admin":true}}');
    const result = await entry.handler(hostile);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("forbidden key");
    expect(hitCount(CONNECTION_PATH)).toBe(0);
  });

  test("the MCP catalogue covers every SDK endpoint exactly once", () => {
    const server = createMcpServer(new OrchidClient());
    const names = server.listTools().map((entry) => entry.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toHaveLength(30);
  });
});
