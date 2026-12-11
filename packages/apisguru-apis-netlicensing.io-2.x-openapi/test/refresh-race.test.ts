import { afterEach, describe, expect, it } from "bun:test";
import { ApiError, NetLicensingClient, createMcpServer, type ClientOptions } from "../src/index";
import { ChaosServer, json, text } from "./chaos/harness";

const servers: ChaosServer[] = [];

function server(): ChaosServer {
  const instance = new ChaosServer().start();
  servers.push(instance);
  return instance;
}

function clientFor(target: ChaosServer, options: ClientOptions = {}): NetLicensingClient {
  return new NetLicensingClient({
    baseUrl: target.baseUrl,
    maxRetries: 1,
    baseDelayMs: 1,
    timeoutMs: 1_000,
    ...options,
  });
}

afterEach(() => {
  while (servers.length > 0) {
    servers.pop()?.stop();
  }
});

describe("chaos: OAuth-style single-flight token refresh", () => {
  it("refreshes exactly once for concurrent 401 responses", async () => {
    const mock = server();
    for (let index = 0; index < 5; index += 1) {
      mock.enqueue(() => text("expired", 401));
    }
    mock.setFallback(() => json({ items: {} }, 200));
    let refreshes = 0;
    const client = clientFor(mock, {
      username: "vendor",
      password: "stale",
      refresh: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 20));
        return { username: "vendor", password: "fresh" };
      },
    });
    const results = await Promise.all([
      client.listProducts(),
      client.listLicensees(),
      client.listTokens(),
      client.listTransactions(),
      client.listPaymentMethods(),
    ]);
    expect(results.length).toBe(5);
    expect(refreshes).toBe(1);
    expect(client.authorizationHeader).toBe(`Basic ${btoa("vendor:fresh")}`);
    expect(mock.callCount).toBe(10);
  });

  it("sends the refreshed credentials on the retried request", async () => {
    const mock = server().enqueue(() => text("expired", 401), () => json({ items: {} }, 200));
    const client = clientFor(mock, {
      username: "vendor",
      password: "stale",
      refresh: async () => ({ username: "vendor", password: "rotated" }),
    });
    await client.listProducts();
    expect(mock.calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("vendor:stale")}`);
    expect(mock.calls[1]?.headers.get("Authorization")).toBe(`Basic ${btoa("vendor:rotated")}`);
  });

  it("does not loop forever when the refresh does not help", async () => {
    const mock = server().setFallback(() => text("expired", 401));
    let refreshes = 0;
    const client = clientFor(mock, {
      username: "vendor",
      password: "stale",
      refresh: async () => {
        refreshes += 1;
        return { username: "vendor", password: "still-stale" };
      },
    });
    const error = await client.listProducts().catch((caught: unknown) => caught);
    expect((error as ApiError).status).toBe(401);
    expect(refreshes).toBe(1);
    expect(mock.callCount).toBe(2);
  });

  it("does not retry a 401 when no refresh callback exists", async () => {
    const mock = server().enqueue(() => text("expired", 401));
    const error = await clientFor(mock, { username: "vendor", password: "stale" })
      .listProducts()
      .catch((caught: unknown) => caught);
    expect((error as ApiError).status).toBe(401);
    expect(mock.callCount).toBe(1);
  });

  it("recovers after a failed refresh instead of caching the rejection", async () => {
    const mock = server()
      .enqueue(() => text("expired", 401), () => text("expired", 401), () => json({ items: {} }, 200));
    let attempts = 0;
    const client = clientFor(mock, {
      username: "vendor",
      password: "stale",
      refresh: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh endpoint unavailable");
        }
        return { username: "vendor", password: "fresh" };
      },
    });
    const first = await client.listProducts().catch((caught: unknown) => caught);
    expect((first as Error).message).toContain("refresh endpoint unavailable");
    const second = await client.listProducts();
    expect(second).toEqual({ items: {} });
    expect(attempts).toBe(2);
  });

  it("never leaks the refresh secret into an error message", async () => {
    const mock = server().setFallback(() => text("expired", 401));
    const client = clientFor(mock, {
      username: "vendor",
      password: "stale",
      refresh: async () => ({ username: "vendor", password: "ultra-secret-value" }),
    });
    const error = await client.listProducts().catch((caught: unknown) => caught);
    expect((error as ApiError).status).toBe(401);
    expect((error as Error).message).not.toContain("ultra-secret-value");
  });

  it("shares one refresh between SDK calls and MCP tool calls", async () => {
    const mock = server();
    mock.enqueue(() => text("expired", 401), () => text("expired", 401));
    mock.setFallback(() => json({ items: {} }, 200));
    let refreshes = 0;
    const client = clientFor(mock, {
      username: "vendor",
      password: "stale",
      refresh: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return { username: "vendor", password: "fresh" };
      },
    });
    const mcp = createMcpServer(client);
    const [direct, viaTool] = await Promise.all([client.listProducts(), mcp.callTool("list_tokens", {})]);
    expect(refreshes).toBe(1);
    expect(viaTool.isError).toBeUndefined();
    expect(direct).toEqual({ items: {} });
  });
});
