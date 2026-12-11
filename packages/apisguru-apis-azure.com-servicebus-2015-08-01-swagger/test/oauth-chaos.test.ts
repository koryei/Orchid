import { describe, expect, test } from "bun:test";
import { OrchidClient, createClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { NAMESPACE, NAMESPACE_NAME, QUEUE, RESOURCE_GROUP, SUB_ID } from "./fixtures";
import { jsonStep, rejectionOf, scripted } from "./chaos-helpers";

const NS_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  namespaceName: NAMESPACE_NAME,
} as const;

const QUEUE_PARAMS = { ...NS_PARAMS, queueName: QUEUE } as const;

describe("chaos: single-flight OAuth refresh", () => {
  test("six concurrent calls share exactly one refresh", async () => {
    const mock = scripted([jsonStep(NAMESPACE)]);
    let refreshes = 0;
    const client = createClient({
      fetch: mock.fetch,
      accessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return `token-${refreshes}`;
      },
    });
    await Promise.all([
      client.getNamespace(NS_PARAMS),
      client.getNamespace(NS_PARAMS),
      client.listQueues(NS_PARAMS),
      client.getQueue(QUEUE_PARAMS),
      client.listTopics(NS_PARAMS),
      client.listOperations(),
    ]);
    expect(refreshes).toBe(1);
    expect(mock.calls).toHaveLength(6);
    expect(new Set(mock.calls.map((call) => call.headers.get("Authorization")))).toEqual(new Set(["Bearer token-1"]));
  });

  test("a rejected refresh is shared by every waiter and the next call retries", async () => {
    const mock = scripted([jsonStep(NAMESPACE)]);
    let refreshes = 0;
    const client = createClient({
      fetch: mock.fetch,
      maxRetries: 0,
      accessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        if (refreshes === 1) {
          throw new Error("refresh failed");
        }
        return `token-${refreshes}`;
      },
    });
    const results = await Promise.all([
      rejectionOf(client.getNamespace(NS_PARAMS)),
      rejectionOf(client.getNamespace(NS_PARAMS)),
      rejectionOf(client.getNamespace(NS_PARAMS)),
    ]);
    expect(results.map((error) => error.message)).toEqual(["refresh failed", "refresh failed", "refresh failed"]);
    expect(refreshes).toBe(1);
    expect(mock.calls).toHaveLength(0);
    const recovered = await client.getNamespace(NS_PARAMS);
    expect(recovered.name).toBe(NAMESPACE_NAME);
    expect(refreshes).toBe(2);
    expect(mock.calls[0]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("sequential requests rotate the token once per in-flight window", async () => {
    const mock = scripted([jsonStep(NAMESPACE)]);
    let refreshes = 0;
    const client = createClient({
      fetch: mock.fetch,
      accessToken: () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getNamespace(NS_PARAMS);
    await client.getNamespace(NS_PARAMS);
    await client.getNamespace(NS_PARAMS);
    expect(refreshes).toBe(3);
    expect(mock.calls.map((call) => call.headers.get("Authorization"))).toEqual([
      "Bearer token-1",
      "Bearer token-2",
      "Bearer token-3",
    ]);
  });

  test("an empty refreshed token omits the Authorization header", async () => {
    const mock = scripted([jsonStep(NAMESPACE)]);
    const client = createClient({ fetch: mock.fetch, accessToken: async () => "" });
    await client.getNamespace(NS_PARAMS);
    expect(mock.calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("the last used token is exposed for redaction only after a refresh", async () => {
    const mock = scripted([jsonStep(NAMESPACE)]);
    const client = createClient({ fetch: mock.fetch, accessToken: async () => "token-redaction" });
    expect(client.lastUsedToken).toBeUndefined();
    await client.getNamespace(NS_PARAMS);
    expect(client.lastUsedToken).toBe("token-redaction");
  });

  test("concurrent MCP tool calls share one refresh", async () => {
    const mock = scripted([jsonStep(NAMESPACE)]);
    let refreshes = 0;
    const server = createMcpServer(
      new OrchidClient({
        fetch: mock.fetch,
        accessToken: async () => {
          refreshes += 1;
          await new Promise((resolve) => setTimeout(resolve, 10));
          return `token-${refreshes}`;
        },
      })
    );
    const results = await Promise.all([
      server.callTool("namespaces_get", NS_PARAMS),
      server.callTool("queues_list_all", NS_PARAMS),
      server.callTool("queues_get", QUEUE_PARAMS),
    ]);
    expect(results.map((result) => result.isError)).toEqual([undefined, undefined, undefined]);
    expect(refreshes).toBe(1);
    expect(mock.calls).toHaveLength(3);
  });

  test("a retry after a 429 resolves the token again for the new attempt", async () => {
    const mock = scripted([jsonStep({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }), jsonStep(NAMESPACE)]);
    let refreshes = 0;
    const client = new OrchidClient({
      fetch: mock.fetch,
      baseDelayMs: 1,
      maxRetries: 1,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getNamespace(NS_PARAMS);
    expect(mock.calls).toHaveLength(2);
    expect(refreshes).toBe(2);
    expect(mock.calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("a static string token never triggers a refresh window", async () => {
    const mock = scripted([jsonStep(NAMESPACE)]);
    const client = createClient({ fetch: mock.fetch, accessToken: "static-token" });
    await Promise.all([client.getNamespace(NS_PARAMS), client.getNamespace(NS_PARAMS)]);
    expect(mock.calls.map((call) => call.headers.get("Authorization"))).toEqual([
      "Bearer static-token",
      "Bearer static-token",
    ]);
  });
});
