import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import { GATEWAY_PARAMS, GATEWAY_PATH, GATEWAYS, SERVICE_PARAMS } from "./fixtures";
import { ChaosServer, hang, networkError, noContent, ok, raw, status } from "./chaos";

describe("MCP chaos", () => {
  test("a retry storm still resolves through the MCP handler", async () => {
    const server = new ChaosServer((call) =>
      call <= 2 ? status(503, { error: { code: "ServiceUnavailable" } }) : ok(GATEWAYS)
    );
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, sleep: async () => undefined });
    const tools = createMcpTools(client);
    const tool = tools.find((entry) => entry.name === "gateway_list_by_service");
    if (!tool) {
      throw new Error("gateway_list_by_service tool missing");
    }
    const result = await tool.handler(SERVICE_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(GATEWAYS));
    expect(server.count).toBe(3);
  });

  test("a timeout is reported as an MCP error result, not a thrown exception", async () => {
    const server = new ChaosServer(() => hang());
    const serverless = createMcpServer(new OrchidClient({ fetch: server.fetch, timeoutMs: 5, maxRetries: 0 }));
    const result = await serverless.callTool("gateway_get", GATEWAY_PARAMS);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("aborted");
  });

  test("a network failure is reported with its message", async () => {
    const server = new ChaosServer(() => networkError("ECONNREFUSED"));
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch, maxRetries: 0 }));
    const result = await mcp.callTool("gateway_get", GATEWAY_PARAMS);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("ECONNREFUSED");
  });

  test("an HTTP failure is prefixed with the status code", async () => {
    const server = new ChaosServer(() => status(504, { error: { code: "GatewayTimeout" } }));
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch, maxRetries: 0 }));
    const result = await mcp.callTool("gateway_get", GATEWAY_PARAMS);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("504:")).toBe(true);
  });

  test("malformed JSON is reported as an MCP error result", async () => {
    const server = new ChaosServer(() => raw("}{", 200));
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch, maxRetries: 0 }));
    const result = await mcp.callTool("gateway_get", GATEWAY_PARAMS);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });

  test("a delete returning 204 reports the deleted marker", async () => {
    const server = new ChaosServer(() => noContent());
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch }));
    const result = await mcp.callTool("gateway_delete", GATEWAY_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("deleted");
    expect(server.calls[0]?.url.pathname).toBe(GATEWAY_PATH);
  });

  test("schema validation rejects path traversal before any request", async () => {
    const server = new ChaosServer(() => ok(GATEWAYS));
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch }));
    const result = await mcp.callTool("gateway_get", { ...GATEWAY_PARAMS, gatewayId: "../other" });
    expect(result.isError).toBe(true);
    expect(server.count).toBe(0);
  });

  test("schema validation rejects CRLF in path parameters", async () => {
    const server = new ChaosServer(() => ok(GATEWAYS));
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch }));
    const result = await mcp.callTool("gateway_get", { ...GATEWAY_PARAMS, gatewayId: "gw\r\nX: 1" });
    expect(result.isError).toBe(true);
    expect(server.count).toBe(0);
  });

  test("prototype-pollution payloads are rejected by the strict schema", async () => {
    const server = new ChaosServer(() => ok(GATEWAYS));
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch }));
    const polluted = { ...GATEWAY_PARAMS, ["__proto__"]: { admin: true } };
    const result = await mcp.callTool("gateway_get", polluted);
    expect(result.isError).toBe(true);
    expect(server.count).toBe(0);
    expect(({} as Record<string, unknown>)["admin"]).toBeUndefined();
  });

  test("a 429 on a write tool surfaces the status and keeps the body intact", async () => {
    const server = new ChaosServer(() => status(429, { error: { code: "TooManyRequests" } }, { "Retry-After": "0" }));
    const mcp = createMcpServer(
      new OrchidClient({ fetch: server.fetch, maxRetries: 0, sleep: async () => undefined })
    );
    const result = await mcp.callTool("gateway_create_or_update", {
      ...GATEWAY_PARAMS,
      body: { properties: { description: "edge" } },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
    expect(server.calls[0]?.body).toBe(JSON.stringify({ properties: { description: "edge" } }));
  });
});
