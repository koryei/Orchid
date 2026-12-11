import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, ServiceFabricMeshClient, type OperationListResult } from "../src/client";
import { createMcpServer, MCP_TOOLS } from "../src/mcp";
import { startChaosServer, type ChaosServer, type Step } from "./chaos";

const SUBSCRIPTION = "00000000-0000-0000-0000-000000000000";
const RESOURCE_GROUP = "sbz_demo";
const TOKEN = "oauth-access-token";
const OK: OperationListResult = { value: [{ name: "Microsoft.ServiceFabricMesh/operations" }] };

const servers: ChaosServer[] = [];

function serve(steps: readonly Step[]): ChaosServer {
  const server = startChaosServer(steps);
  servers.push(server);
  return server;
}

afterEach(() => {
  while (servers.length > 0) {
    servers.pop()?.stop();
  }
});

/** A token provider that counts calls and resolves after `ms`. */
function countingProvider(ms = 5): { provider: () => Promise<string>; calls: () => number } {
  let calls = 0;
  return {
    provider: async (): Promise<string> => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, ms));
      return TOKEN;
    },
    calls: () => calls,
  };
}

describe("oauth refresh race", () => {
  test("collapses 12 concurrent requests into one refresh", async () => {
    const server = serve([{ kind: "json", body: OK }]);
    const counter = countingProvider();
    const client = new ServiceFabricMeshClient({ baseUrl: server.url, tokenProvider: counter.provider });
    await Promise.all(Array.from({ length: 12 }, () => client.operationsList()));
    expect(counter.calls()).toBe(1);
    expect(server.hits).toHaveLength(12);
    for (const hit of server.hits) {
      expect(hit.authorization).toBe(`Bearer ${TOKEN}`);
    }
  });

  test("reuses the cached token on later calls", async () => {
    const server = serve([{ kind: "json", body: OK }]);
    const counter = countingProvider();
    const client = new ServiceFabricMeshClient({ baseUrl: server.url, tokenProvider: counter.provider });
    await client.operationsList();
    await client.operationsList();
    expect(counter.calls()).toBe(1);
  });

  test("a failed refresh rejects every waiter and allows a later retry", async () => {
    const server = serve([{ kind: "json", body: OK }]);
    let calls = 0;
    const provider = async (): Promise<string> => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      if (calls === 1) {
        throw new Error("refresh rejected");
      }
      return TOKEN;
    };
    const client = new ServiceFabricMeshClient({ baseUrl: server.url, tokenProvider: provider });
    const failed = await Promise.allSettled([client.operationsList(), client.operationsList()]);
    expect(failed.every((entry) => entry.status === "rejected")).toBe(true);
    expect(calls).toBe(1);

    expect(await client.operationsList()).toEqual(OK);
    expect(calls).toBe(2);
    expect(server.hits).toHaveLength(1);
  });

  test("refresh storms across different endpoints share one in-flight refresh", async () => {
    const server = serve([{ kind: "json", body: { value: [] } }]);
    const counter = countingProvider(10);
    const client = new ServiceFabricMeshClient({ baseUrl: server.url, tokenProvider: counter.provider });
    await Promise.all([
      client.operationsList(),
      client.applicationListBySubscription(SUBSCRIPTION),
      client.volumeGet(SUBSCRIPTION, RESOURCE_GROUP, "volume"),
      client.secretValueListValue(SUBSCRIPTION, RESOURCE_GROUP, "secret", "v1"),
    ]);
    expect(counter.calls()).toBe(1);
    expect(server.hits.map((hit) => hit.method)).toEqual(["GET", "GET", "GET", "POST"]);
  });

  test("a static token wins when no provider is configured", async () => {
    const server = serve([{ kind: "json", body: OK }]);
    const client = new ServiceFabricMeshClient({ baseUrl: server.url, token: "static-token" });
    await client.operationsList();
    expect(server.hits[0]?.authorization).toBe("Bearer static-token");
  });

  test("never sends an Authorization header without a token", async () => {
    const server = serve([{ kind: "json", body: OK }]);
    await new ServiceFabricMeshClient({ baseUrl: server.url }).operationsList();
    expect(server.hits[0]?.authorization).toBeNull();
  });

  test("does not leak the token into an ApiError after a 401", async () => {
    const server = serve([{ kind: "json", status: 401, body: { message: `invalid Bearer ${TOKEN}` } }]);
    const client = new ServiceFabricMeshClient({ baseUrl: server.url, token: TOKEN });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(error instanceof Error ? error.message : "").not.toContain(TOKEN);
  });
});

describe("mcp under chaos", () => {
  test("reports a 429 tool error after the retry budget is exhausted", async () => {
    const server = serve([{ kind: "json", status: 429, headers: { "Retry-After": "0" }, body: { message: "slow" } }]);
    const mcp = createMcpServer(
      new ServiceFabricMeshClient({ baseUrl: server.url, maxRetries: 1, baseDelayMs: 1 })
    );
    const result = await mcp.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
    expect(server.hits).toHaveLength(2);
  });

  test("returns a tool result once a flapping upstream recovers", async () => {
    const server = serve([
      { kind: "text", status: 503, text: "unavailable" },
      { kind: "json", body: { value: [{ name: "sampleApplication" }] } },
    ]);
    const mcp = createMcpServer(
      new ServiceFabricMeshClient({ baseUrl: server.url, maxRetries: 1, baseDelayMs: 1 })
    );
    const result = await mcp.callTool("application_list_by_resource_group", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [{ name: "sampleApplication" }] }));
    expect(server.hits).toHaveLength(2);
  });

  test("validates the tail query parameter before any request", async () => {
    const server = serve([{ kind: "json", body: { content: "logs" } }]);
    const mcp = createMcpServer(new ServiceFabricMeshClient({ baseUrl: server.url }));
    const invalid = await mcp.callTool("code_package_get_container_logs", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      applicationResourceName: "app",
      serviceResourceName: "svc",
      replicaName: "0",
      codePackageName: "code",
      tail: -1,
    });
    expect(invalid.isError).toBe(true);
    expect(server.hits).toHaveLength(0);

    const valid = await mcp.callTool("code_package_get_container_logs", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      applicationResourceName: "app",
      serviceResourceName: "svc",
      replicaName: "0",
      codePackageName: "code",
      tail: 5,
    });
    expect(valid.isError).toBeUndefined();
    expect(server.hits[0]?.query).toContain("tail=5");
  });

  test("every tool has a strict schema that rejects an empty object with unknown keys", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ bogusKey: 1 }).success).toBe(false);
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("a hanging upstream surfaces as a tool error, not a crash", async () => {
    const server = serve([{ kind: "hang", ms: 5_000 }]);
    const mcp = createMcpServer(
      new ServiceFabricMeshClient({ baseUrl: server.url, timeoutMs: 25, maxRetries: 0 })
    );
    const result = await mcp.callTool("operations_list", {});
    expect(result.isError).toBe(true);
  });
});
