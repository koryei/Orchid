import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { ACCESS_POLICY_LIST, ENVIRONMENT, ENV_NAME, RESOURCE_GROUP, SUB_ID } from "./fixtures";
import { createChaosServer } from "./chaos-mock";

const ENV_BASE = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, environmentName: ENV_NAME } as const;
const ENV_PARAMS = { resourceGroupName: RESOURCE_GROUP, environmentName: ENV_NAME } as const;

describe("chaos: SDK edge cases", () => {
  test("a subscription id configured on the client fills the path template", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    const url = client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.TimeSeriesInsights/environments");
    expect(url.pathname).toBe(`/subscriptions/${SUB_ID}/providers/Microsoft.TimeSeriesInsights/environments`);
  });

  test("a missing subscription id is refused before any request is made", async () => {
    const server = createChaosServer([{ kind: "json", body: ENVIRONMENT }]);
    const client = new OrchidClient({ fetch: server.fetch });
    await expect(client.environmentsListBySubscription()).rejects.toThrow("Missing required path parameter");
    expect(server.calls).toHaveLength(0);
  });

  test("an explicit subscription path parameter wins over the client default", async () => {
    const server = createChaosServer([{ kind: "json", body: { value: [] } }]);
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID });
    await client.environmentsListBySubscription();
    const url = client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "other-sub" });
    expect(url.pathname).toBe("/subscriptions/other-sub/x");
    expect(server.calls[0]?.url.pathname.startsWith(`/subscriptions/${SUB_ID}`)).toBe(true);
  });

  test("path parameters with spaces or unicode are percent-encoded, not dropped", async () => {
    const server = createChaosServer([{ kind: "json", body: ENVIRONMENT }]);
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID });
    await client.environmentsGet({ resourceGroupName: "rg with space", environmentName: "env-ü" });
    const pathname = server.calls[0]?.url.pathname ?? "";
    expect(pathname).toContain("rg%20with%20space");
    expect(pathname).toContain("env-%C3%BC");
  });

  test("a base URL with a path prefix keeps its prefix and its origin", () => {
    const client = new OrchidClient({ baseUrl: "https://proxy.example.test/arm/", subscriptionId: SUB_ID });
    const url = client.buildUrl("/providers/Microsoft.TimeSeriesInsights/operations");
    expect(url.origin).toBe("https://proxy.example.test");
    expect(url.pathname).toBe("/arm/providers/Microsoft.TimeSeriesInsights/operations");
  });

  test("a caller signal that is already aborted still forwards into the request", async () => {
    const server = createChaosServer([{ kind: "hang" }]);
    const controller = new AbortController();
    controller.abort();
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, timeoutMs: 5_000, maxRetries: 0 });
    const error = await client
      .environmentsGet(ENV_PARAMS, { signal: controller.signal })
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(Error);
    expect(server.calls).toHaveLength(1);
  });

  test("maxRetries zero never retries a transient failure", async () => {
    const server = createChaosServer([{ kind: "json", body: {}, status: 503 }]);
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.environmentsGet(ENV_PARAMS)).rejects.toThrow("HTTP 503");
    expect(server.calls).toHaveLength(1);
  });
});

describe("chaos: MCP edge cases", () => {
  test("a hanging upstream is reported as an MCP error after the timeout", async () => {
    const server = createChaosServer([{ kind: "hang" }]);
    const mcp = createMcpServer(
      new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, timeoutMs: 20, maxRetries: 0 })
    );
    const result = await mcp.callTool("environments_get", ENV_BASE);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.length).toBeGreaterThan(0);
  });

  test("a malformed JSON payload becomes an MCP error instead of a crash", async () => {
    const server = createChaosServer([{ kind: "raw", text: "<<garbage>>", status: 200 }]);
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, maxRetries: 0 }));
    const result = await mcp.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });

  test("a delete tool reports null after an empty 204 response", async () => {
    const server = createChaosServer([{ kind: "empty", status: 204 }]);
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, maxRetries: 0 }));
    const result = await mcp.callTool("environments_delete", ENV_BASE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("schema validation rejects a bad subscription id without calling upstream", async () => {
    const server = createChaosServer([{ kind: "json", body: ACCESS_POLICY_LIST }]);
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID }));
    const result = await mcp.callTool("environments_get", { ...ENV_BASE, subscriptionId: "bad id!" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
    expect(server.calls).toHaveLength(0);
  });

  test("every MCP tool exposes a strict Zod schema and a handler", () => {
    expect(MCP_TOOLS.length).toBeGreaterThan(0);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });
});
