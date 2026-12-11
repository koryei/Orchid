import { afterEach, describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import { json, serveChaos, type ChaosServer } from "./mock-server";

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "myResourceGroup";
const REG = "myRegistry";
const BASE = { subscriptionId: SUB, resourceGroupName: RG, registryName: REG };

const running: ChaosServer[] = [];

const start = (respond: Parameters<typeof serveChaos>[0]): ChaosServer => {
  const server = serveChaos(respond);
  running.push(server);
  return server;
};

afterEach(() => {
  while (running.length > 0) {
    running.pop()?.stop();
  }
});

describe("chaos: MCP dispatch under failure", () => {
  test("a 503 storm is reported as an error result, never a throw", async () => {
    const server = start(() => json({ message: "down" }, 503));
    const tools = createMcpTools(new OrchidClient({ baseUrl: server.url, maxRetries: 1, baseDelayMs: 1 }));
    const tool = tools.find((entry) => entry.name === "registries_get");
    if (!tool) {
      throw new Error("registries_get tool missing");
    }
    const result = await tool.handler(BASE);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
    expect(server.state.hits).toBe(2);
  });

  test("a malformed JSON body surfaces as an error result", async () => {
    const server = start(() => new Response("<html>gateway</html>", { status: 200 }));
    const server3000 = createMcpServer(new OrchidClient({ baseUrl: server.url, maxRetries: 0 }));
    const result = await server3000.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });

  test("an empty 204 delete serializes as null", async () => {
    const server = start(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ baseUrl: server.url }));
    const tool = tools.find((entry) => entry.name === "registries_delete");
    if (!tool) {
      throw new Error("registries_delete tool missing");
    }
    const result = await tool.handler(BASE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("a timeout during MCP dispatch becomes an error result", async () => {
    const server = start(() => new Promise<Response>(() => undefined));
    const server2 = createMcpServer(new OrchidClient({ baseUrl: server.url, timeoutMs: 40, maxRetries: 0 }));
    const result = await server2.callTool("operations_list", {});
    expect(result.isError).toBe(true);
  });

  test("concurrent MCP calls keep independent results", async () => {
    const server = start((request) => {
      const name = new URL(request.url).pathname.split("/").pop() ?? "unknown";
      return name === "ping" ? json({ id: "ping-id" }) : json({ value: [] });
    });
    const server3 = createMcpServer(new OrchidClient({ baseUrl: server.url }));
    const results = await Promise.all([
      server3.callTool("operations_list", {}),
      server3.callTool("webhooks_ping", { ...BASE, webhookName: "myWebhook" }),
      server3.callTool("registries_list", { subscriptionId: SUB }),
    ]);
    expect(results[0]?.content[0]?.text).toBe(JSON.stringify({ value: [] }));
    expect(results[1]?.content[0]?.text).toBe(JSON.stringify({ id: "ping-id" }));
    expect(results.every((entry) => entry.isError === undefined)).toBe(true);
  });

  test("invalid input is rejected before any HTTP call", async () => {
    const server = start(() => json({ value: [] }));
    const server4 = createMcpServer(new OrchidClient({ baseUrl: server.url }));
    const result = await server4.callTool("registries_get", { subscriptionId: SUB, registryName: "ab" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
    expect(server.state.hits).toBe(0);
  });
});
