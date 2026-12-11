import { afterEach, describe, expect, test } from "bun:test";
import { AppConfigurationClient } from "../src/client";
import { TokenSource } from "../src/security";
import { createMcpServer } from "../src/mcp";
import { hang, jsonResponse, sleep, startChaos, type ChaosHandler, type ChaosServer } from "./chaos-server";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "myResourceGroup";
const STORE = "contoso";

const started: ChaosServer[] = [];

afterEach(() => {
  for (const server of started) {
    server.stop();
  }
  started.length = 0;
});

function chaos(handler: ChaosHandler): ChaosServer {
  const server = startChaos(handler);
  started.push(server);
  return server;
}

describe("chaos: AbortController timeouts and cancellation", () => {
  test("a hung upstream is aborted by the per-attempt timeout", async () => {
    const server = chaos((_call, request) => hang(request));
    const client = new AppConfigurationClient({
      baseUrl: server.baseUrl,
      timeoutMs: 25,
      maxRetries: 0,
      baseDelayMs: 1,
    });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.name).toBe("AbortError");
    }
    expect(server.calls()).toBe(1);
  });

  test("a hung upstream is retried after each timeout", async () => {
    const server = chaos((call, request) => (call < 3 ? hang(request) : jsonResponse({ value: [] })));
    const client = new AppConfigurationClient({
      baseUrl: server.baseUrl,
      timeoutMs: 25,
      maxRetries: 2,
      baseDelayMs: 1,
    });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(server.calls()).toBe(3);
  });

  test("a pre-aborted signal rejects without any request", async () => {
    const server = chaos(() => jsonResponse({ value: [] }));
    const client = new AppConfigurationClient({ baseUrl: server.baseUrl });
    const controller = new AbortController();
    controller.abort();
    const error = await client.listOperations(undefined, { signal: controller.signal }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.name).toBe("AbortError");
    }
    expect(server.calls()).toBe(0);
  });

  test("aborting mid-flight cancels the pending request", async () => {
    const server = chaos((_call, request) => hang(request));
    const client = new AppConfigurationClient({ baseUrl: server.baseUrl, timeoutMs: 5_000, maxRetries: 2 });
    const controller = new AbortController();
    const pending = client.listOperations(undefined, { signal: controller.signal }).catch((err: unknown) => err);
    await sleep(10);
    controller.abort();
    const error = await pending;
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.name).toBe("AbortError");
    }
  });

  test("aborting during a Retry-After backoff stops the retry loop", async () => {
    const server = chaos(() => jsonResponse({ message: "slow down" }, 429, { "Retry-After": "5" }));
    const client = new AppConfigurationClient({ baseUrl: server.baseUrl, maxRetries: 2 });
    const controller = new AbortController();
    const start = performance.now();
    const pending = client.listOperations(undefined, { signal: controller.signal }).catch((err: unknown) => err);
    await sleep(25);
    controller.abort();
    const error = await pending;
    const elapsed = performance.now() - start;
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.name).toBe("AbortError");
    }
    expect(elapsed).toBeLessThan(1_000);
    expect(server.calls()).toBe(1);
  });
});

describe("chaos: single-flight OAuth refresh races", () => {
  test("the TokenSource refreshes once for a burst of concurrent callers", async () => {
    let refreshes = 0;
    const source = new TokenSource(undefined, async () => {
      refreshes += 1;
      await sleep(5);
      return `token-${refreshes}`;
    });
    const values = await Promise.all(Array.from({ length: 25 }, () => source.get()));
    expect(refreshes).toBe(1);
    expect(new Set(values)).toEqual(new Set(["token-1"]));
  });

  test("a failed refresh is not cached and can be retried", async () => {
    let attempts = 0;
    const source = new TokenSource(undefined, async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh denied");
      }
      return "recovered";
    });
    await expect(source.get()).rejects.toThrow("refresh denied");
    await expect(source.get()).resolves.toBe("recovered");
    expect(attempts).toBe(2);
  });

  test("concurrent MCP tool calls share exactly one refresh", async () => {
    let refreshes = 0;
    const server = chaos(() => jsonResponse({ value: [] }));
    const client = new AppConfigurationClient({
      baseUrl: server.baseUrl,
      tokenProvider: async () => {
        refreshes += 1;
        await sleep(5);
        return "shared-token";
      },
    });
    const mcp = createMcpServer(client);
    const calls = Array.from({ length: 8 }, () => mcp.callTool("operations_list", {}));
    const results = await Promise.all(calls);
    expect(refreshes).toBe(1);
    expect(results.every((result) => result.isError === undefined)).toBe(true);
    expect(server.calls()).toBe(8);
  });

  test("the refresh race never leaks a token into a tool error", async () => {
    const secret = "race-secret-token-value";
    const server = chaos(() => jsonResponse({ code: "Forbidden", message: `denied ${secret}` }, 403));
    const client = new AppConfigurationClient({
      baseUrl: server.baseUrl,
      maxRetries: 0,
      tokenProvider: async () => secret,
    });
    const mcp = createMcpServer(client);
    const result = await mcp.callTool("configuration_stores_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      configStoreName: STORE,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("403:")).toBe(true);
    expect(result.content[0]?.text).not.toContain(secret);
  });

  test("a burst of concurrent requests sees one consistent bearer token", async () => {
    const tokens: string[] = [];
    let refreshes = 0;
    const server = chaos((_call, request) => {
      tokens.push(request.headers.get("Authorization") ?? "");
      return jsonResponse({ value: [] });
    });
    const client = new AppConfigurationClient({
      baseUrl: server.baseUrl,
      tokenProvider: async () => {
        refreshes += 1;
        await sleep(5);
        return "consistent-token";
      },
    });
    await Promise.all(Array.from({ length: 6 }, () => client.listOperations()));
    expect(refreshes).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(["Bearer consistent-token"]));
  });
});
