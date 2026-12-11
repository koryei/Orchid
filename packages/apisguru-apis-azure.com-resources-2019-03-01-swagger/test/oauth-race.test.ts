import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { ChaosMockServer, jsonStep, requestAt } from "./chaos-server";

const SUB = "00000000-0000-0000-0000-000000000000";
const server = new ChaosMockServer().start();

beforeEach(() => {
  server.reset();
  server.program(jsonStep({ value: [] }));
});

afterAll(() => {
  server.stop();
});

interface RefreshCounter {
  refreshes: number;
  readonly provider: () => Promise<string>;
}

function countingProvider(delayMs = 5, failFirst = false): RefreshCounter {
  const counter: RefreshCounter = {
    refreshes: 0,
    provider: async (): Promise<string> => {
      counter.refreshes += 1;
      const issued = counter.refreshes;
      if (failFirst && issued === 1) {
        await Bun.sleep(delayMs);
        throw new Error("refresh rejected");
      }
      await Bun.sleep(delayMs);
      return `token-${issued}`;
    },
  };
  return counter;
}

describe("oauth: single-flight refresh", () => {
  test("twenty concurrent calls share exactly one refresh", async () => {
    const counter = countingProvider(10);
    const sdk = new OrchidClient({ baseUrl: server.url, subscriptionId: SUB, tokenProvider: counter.provider });
    await Promise.all(Array.from({ length: 20 }, () => sdk.tagsList()));
    expect(counter.refreshes).toBe(1);
    expect(server.requests).toHaveLength(20);
    expect(server.requests.every((entry) => entry.authorization === "Bearer token-1")).toBe(true);
  });

  test("a refresh started later issues a new token", async () => {
    const counter = countingProvider(2);
    const sdk = new OrchidClient({ baseUrl: server.url, subscriptionId: SUB, tokenProvider: counter.provider });
    await sdk.tagsList();
    await sdk.tagsList();
    expect(counter.refreshes).toBe(2);
    expect(requestAt(server.requests, 1).authorization).toBe("Bearer token-2");
  });

  test("a failed refresh is not cached and the next call retries", async () => {
    const counter = countingProvider(2, true);
    const sdk = new OrchidClient({ baseUrl: server.url, subscriptionId: SUB, tokenProvider: counter.provider });
    await expect(sdk.tagsList()).rejects.toThrow("refresh rejected");
    await sdk.tagsList();
    expect(counter.refreshes).toBe(2);
    expect(requestAt(server.requests, 0).authorization).toBe("Bearer token-2");
  });

  test("concurrent callers all observe the same refresh failure", async () => {
    let attempts = 0;
    const provider = async (): Promise<string> => {
      attempts += 1;
      await Bun.sleep(5);
      throw new Error("oauth endpoint down");
    };
    const sdk = new OrchidClient({ baseUrl: server.url, subscriptionId: SUB, tokenProvider: provider });
    const outcomes = await Promise.allSettled([sdk.tagsList(), sdk.operationsList(), sdk.resourcesList()]);
    expect(outcomes.every((entry) => entry.status === "rejected")).toBe(true);
    expect(attempts).toBe(1);
    expect(server.requests).toHaveLength(0);
  });

  test("a static token bypasses the provider entirely", async () => {
    const counter = countingProvider(1);
    const sdk = new OrchidClient({
      baseUrl: server.url,
      subscriptionId: SUB,
      token: "static-token",
      tokenProvider: counter.provider,
    });
    await sdk.tagsList();
    expect(counter.refreshes).toBe(0);
    expect(requestAt(server.requests, 0).authorization).toBe("Bearer static-token");
  });

  test("no Authorization header is sent when no token source exists", async () => {
    const sdk = new OrchidClient({ baseUrl: server.url, subscriptionId: SUB });
    await sdk.tagsList();
    expect(requestAt(server.requests, 0).authorization).toBeNull();
  });

  test("a refresh race with a rotating token keeps every request on one token", async () => {
    let issued = 0;
    const provider = async (): Promise<string> => {
      issued += 1;
      await Bun.sleep(8);
      return `rotating-${issued}`;
    };
    const sdk = new OrchidClient({ baseUrl: server.url, subscriptionId: SUB, tokenProvider: provider });
    await Promise.all([sdk.tagsList(), sdk.operationsList(), sdk.resourceGroupsList(), sdk.providersList()]);
    expect(issued).toBe(1);
    const sent = new Set(server.requests.map((entry) => entry.authorization));
    expect(sent.size).toBe(1);
    expect(sent.has("Bearer rotating-1")).toBe(true);
  });

  test("retries reuse the token resolved for the call", async () => {
    server.reset();
    server.program(jsonStep({ error: "throttled" }, 429), jsonStep({ value: [] }));
    const counter = countingProvider(2);
    const sdk = new OrchidClient({
      baseUrl: server.url,
      subscriptionId: SUB,
      tokenProvider: counter.provider,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    await sdk.tagsList();
    expect(counter.refreshes).toBe(1);
    expect(server.requests).toHaveLength(2);
    expect(server.requests.every((entry) => entry.authorization === "Bearer token-1")).toBe(true);
  });

  test("MCP tool calls share one refresh across concurrent handlers", async () => {
    const counter = countingProvider(6);
    const mcp = createMcpServer(
      new OrchidClient({ baseUrl: server.url, subscriptionId: SUB, tokenProvider: counter.provider })
    );
    await Promise.all([
      mcp.callTool("tags_list", {}),
      mcp.callTool("operations_list", {}),
      mcp.callTool("resource_groups_list", {}),
      mcp.callTool("resources_list", {}),
    ]);
    expect(counter.refreshes).toBe(1);
    expect(server.requests).toHaveLength(4);
  });
});
