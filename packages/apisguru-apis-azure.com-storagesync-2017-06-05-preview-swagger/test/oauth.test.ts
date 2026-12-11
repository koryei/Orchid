import { describe, expect, test } from "bun:test";
import { StorageSyncClient, createClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { RESOURCE_GROUP, SERVICE_NAME, SUBSCRIPTION, SYNC_GROUP, json, mockFetch, scriptedFetch } from "./helpers";

describe("chaos: OAuth single-flight refresh", () => {
  test("many concurrent requests share exactly one refresh", async () => {
    let releases: (token: string) => void = () => undefined;
    const gate = new Promise<string>((resolve) => {
      releases = resolve;
    });
    let refreshes = 0;
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({
      fetch,
      tokenProvider: async () => {
        refreshes += 1;
        return await gate;
      },
    });
    const pending = Array.from({ length: 8 }, () => client.listOperations());
    await Promise.resolve();
    releases("shared-token");
    await Promise.all(pending);
    expect(refreshes).toBe(1);
    expect(client.refreshCount).toBe(1);
    expect(calls).toHaveLength(8);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer shared-token");
    }
  });

  test("a 401 forces exactly one re-refresh for a concurrent wave", async () => {
    let refreshes = 0;
    let releases: (token: string) => void = () => undefined;
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call <= 2 ? json({ message: "expired" }, 401) : json({ value: [] })
    );
    const client = createClient({
      fetch,
      maxRetries: 0,
      tokenProvider: async (context) => {
        refreshes += 1;
        expect(context.attempt).toBe(refreshes);
        if (refreshes === 1) return "stale-token";
        return await new Promise<string>((resolve) => {
          releases = resolve;
        });
      },
    });
    const pending = [client.listOperations(), client.listOperations()];
    await new Promise((resolve) => setTimeout(resolve, 1));
    releases("fresh-token");
    await Promise.all(pending);
    expect(refreshes).toBe(2);
    expect(calls).toHaveLength(4);
    expect(calls[2]?.headers.get("Authorization")).toBe("Bearer fresh-token");
    expect(calls[3]?.headers.get("Authorization")).toBe("Bearer fresh-token");
  });

  test("a 401 without a token provider is not retried", async () => {
    const { fetch, calls } = scriptedFetch([{ status: 401, body: { message: "no auth" } }]);
    const client = createClient({ fetch, token: "static-token", maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("a failing refresh surfaces once and does not poison later calls", async () => {
    let attempts = 0;
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = createClient({
      fetch,
      maxRetries: 0,
      tokenProvider: async () => {
        attempts += 1;
        if (attempts === 1) throw new Error("refresh failed");
        return "recovered-token";
      },
    });
    await expect(client.listOperations()).rejects.toThrow("refresh failed");
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(attempts).toBe(2);
  });

  test("a 401 refresh that also fails does not loop forever", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch(() => json({ message: "expired" }, 401));
    const client = createClient({
      fetch,
      maxRetries: 0,
      tokenProvider: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await expect(client.listOperations()).rejects.toThrow("HTTP 401");
    expect(refreshes).toBe(2);
    expect(calls).toHaveLength(2);
  });

  test("invalidateToken forces the next call to refresh", async () => {
    let refreshes = 0;
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = createClient({
      fetch,
      tokenProvider: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.listOperations();
    await client.listOperations();
    expect(refreshes).toBe(1);
    client.invalidateToken();
    await client.listOperations();
    expect(refreshes).toBe(2);
  });

  test("refresh stays single-flight while a retry backoff is pending", async () => {
    let refreshes = 0;
    const { fetch, calls } = scriptedFetch([
      { status: 429, headers: { "Retry-After": "0" } },
      { body: { value: [] } },
      { body: { value: [] } },
    ]);
    const client = new StorageSyncClient({
      fetch,
      maxRetries: 1,
      baseDelayMs: 1,
      sleep: async () => {
        await new Promise((resolve) => setTimeout(resolve, 1));
      },
      tokenProvider: async () => {
        refreshes += 1;
        return "token";
      },
    });
    await Promise.all([client.listOperations(), client.listOperations()]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(3);
  });
});

describe("chaos: MCP tools under a flaky upstream", () => {
  test("a tool handler retries a 503 and returns the recovered payload", async () => {
    const { fetch, calls } = scriptedFetch([{ status: 503 }, { body: { value: [{ name: "sg" }] } }]);
    const server = createMcpServer(
      new StorageSyncClient({ fetch, maxRetries: 1, baseDelayMs: 1, sleep: async () => undefined })
    );
    const result = await server.callTool("sync_groups_list_by_storage_sync_service", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      storageSyncServiceName: SERVICE_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"sg\"}]}");
    expect(calls).toHaveLength(2);
  });

  test("a tool handler reports an exhausted 429 as an error result", async () => {
    const { fetch } = scriptedFetch([{ status: 429, headers: { "Retry-After": "0" }, body: { message: "quota" } }]);
    const server = createMcpServer(new StorageSyncClient({ fetch, maxRetries: 1, sleep: async () => undefined }));
    const result = await server.callTool("sync_groups_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      storageSyncServiceName: SERVICE_NAME,
      syncGroupName: SYNC_GROUP,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("a tool handler survives malformed JSON without throwing", async () => {
    const { fetch } = scriptedFetch([{ status: 200, text: "{oops" }]);
    const server = createMcpServer(new StorageSyncClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("200: Malformed JSON response");
  });

  test("a tool handler reports timeouts as error results", async () => {
    const { fetch } = scriptedFetch([{ hang: true }]);
    const server = createMcpServer(new StorageSyncClient({ fetch, timeoutMs: 5, maxRetries: 0 }));
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.includes("timed out")).toBe(true);
  });

  test("parallel tool calls share one refresh and keep their own responses", async () => {
    let refreshes = 0;
    const { fetch } = mockFetch((url) => json({ path: url.pathname.split("/").pop() }));
    const server = createMcpServer(
      createClient({
        fetch,
        tokenProvider: async () => {
          refreshes += 1;
          await new Promise((resolve) => setTimeout(resolve, 1));
          return "mcp-token";
        },
      })
    );
    const results = await Promise.all([
      server.callTool("operations_list", {}),
      server.callTool("sync_groups_list_by_storage_sync_service", {
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        storageSyncServiceName: SERVICE_NAME,
      }),
      server.callTool("sync_groups_get", {
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        storageSyncServiceName: SERVICE_NAME,
        syncGroupName: SYNC_GROUP,
      }),
    ]);
    expect(refreshes).toBe(1);
    expect(results.map((result) => result.isError)).toEqual([undefined, undefined, undefined]);
    expect(results[0]?.content[0]?.text).toBe("{\"path\":\"operations\"}");
    expect(results[2]?.content[0]?.text).toBe(`{\"path\":\"${SYNC_GROUP}\"}`);
  });
});
