import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { json, mockFetch } from "./helpers";

describe("MCP server", () => {
  test("exposes one strict-Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(58);
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(58);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const operationIds = new Set(MCP_TOOLS.map((tool) => tool.operationId));
    expect(operationIds.has("balanceSheetOne")).toBe(true);
    expect(operationIds.has("companyInfoOne")).toBe(true);
    expect(operationIds.has("profitAndLossOne")).toBe(true);
    expect(operationIds.has("invoicesAll")).toBe(true);
    expect(operationIds.has("taxRatesDelete")).toBe(true);
    expect(MCP_TOOLS.filter((tool) => tool.method === "GET")).toHaveLength(25);
  });

  test("bills_one handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { id: "b1" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "bills_one");
    if (!tool) {
      throw new Error("bills_one tool missing");
    }
    const result = await tool.handler({ id: "b1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ data: { id: "b1" } }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/accounting/bills/b1");
  });

  test("invoices_add forwards the payload as a JSON POST body", async () => {
    const { fetch, calls } = mockFetch(() => json({ status_code: 201, data: { id: "i1" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "invoices_add");
    if (!tool) {
      throw new Error("invoices_add tool missing");
    }
    const result = await tool.handler({ body: { number: "OIT00546" } });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe(JSON.stringify({ number: "OIT00546" }));
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("invoices_all", { limit: 0 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("tax_rates_one", { id: "t1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result while listTools covers all tools", async () => {
    const { fetch } = mockFetch(() => json({ data: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(58);
    expect(server.name).toBe("apisguru-apis-apideck.com-accounting-10.0.0-openapi");
  });
});
