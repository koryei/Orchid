/**
 * Chaos tests at the MCP boundary: tool handlers must survive flaky upstreams,
 * report failures as tool errors with the HTTP status prefix, and never leak
 * credentials or throw out of a handler.
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { NetAppClient } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import { ChaosServer, empty, failure, hang, malformed, ok } from "./mock-server";

const SCOPE = {
  subscriptionId: "11111111-2222-3333-4444-555555555555",
  resourceGroupName: "rg-netapp",
  accountName: "account1",
};
const POOL_SCOPE = { ...SCOPE, poolName: "pool1" };
const VOLUME_SCOPE = { ...POOL_SCOPE, volumeName: "volume1" };

let server: ChaosServer;

beforeEach(() => {
  server = new ChaosServer().start();
});

afterEach(() => {
  server.stop();
});

function serverFor(options: { maxRetries?: number; timeoutMs?: number } = {}) {
  return createMcpServer(
    new NetAppClient({
      fetch: server.fetch(),
      baseDelayMs: 1,
      maxRetries: options.maxRetries ?? 2,
      timeoutMs: options.timeoutMs ?? 1_000,
    })
  );
}

describe("chaos: MCP tool handlers", () => {
  test("a 429 with Retry-After is absorbed and the tool succeeds", async () => {
    server.script([failure(429, { "Retry-After": "0" }), ok({ value: [{ name: "op" }] })]);
    const result = await serverFor().callTool("operations_list", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"op"}]}');
    expect(server.hits).toBe(2);
  });

  test("a persistent 503 becomes a tool error prefixed with the status", async () => {
    server.script([failure(503, {}, { code: "Unavailable", message: "down" })]);
    const result = await serverFor({ maxRetries: 1 }).callTool("accounts_list", {
      subscriptionId: SCOPE.subscriptionId,
      resourceGroupName: SCOPE.resourceGroupName,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
    expect(server.hits).toBe(2);
  });

  test("malformed JSON surfaces as a tool error instead of throwing", async () => {
    server.script([malformed(200)]);
    const result = await serverFor({ maxRetries: 0 }).callTool("accounts_get", SCOPE);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });

  test("a hanging upstream is bounded by the timeout", async () => {
    server.script([hang()]);
    const started = performance.now();
    const result = await serverFor({ maxRetries: 0, timeoutMs: 25 }).callTool("pools_list", SCOPE);
    const elapsed = performance.now() - started;
    expect(result.isError).toBe(true);
    expect(elapsed).toBeLessThan(1_500);
  });

  test("an empty 204 delete returns a null payload", async () => {
    server.script([empty(204)]);
    const result = await serverFor().callTool("snapshots_delete", {
      ...VOLUME_SCOPE,
      snapshotName: "snapshot1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("concurrent tools over a flaky upstream all settle", async () => {
    server.script([failure(502), failure(503), ok({ value: [] })]);
    const mcp = serverFor({ maxRetries: 2 });
    const results = await Promise.all(
      Array.from({ length: 10 }, () => mcp.callTool("volumes_list", POOL_SCOPE))
    );
    for (const entry of results) {
      expect(entry.isError).toBeUndefined();
    }
  });

  test("a body that fails Zod validation never reaches the network", async () => {
    server.script([ok({})]);
    const result = await serverFor().callTool("volumes_create_or_update", {
      ...VOLUME_SCOPE,
      body: { location: "eastus", properties: { creationToken: "" } },
    });
    expect(result.isError).toBe(true);
    expect(server.hits).toBe(0);
  });

  test("every tool exposes a strict schema and a handler", () => {
    const tools = createMcpTools(new NetAppClient({ fetch: server.fetch() }));
    expect(tools).toHaveLength(22);
    for (const tool of tools) {
      const probe = tool.name === "operations_list" ? { unexpected: true } : {};
      expect(tool.inputSchema.safeParse(probe).success).toBe(false);
      expect(typeof tool.handler).toBe("function");
    }
  });
});
