import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { json, mockFetch } from "./helpers";

describe("MCP server", () => {
  test("exposes one strict-Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(127);
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(127);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const operationIds = new Set(MCP_TOOLS.map((tool) => tool.operationId));
    expect(operationIds.has("list-bills")).toBe(true);
    expect(operationIds.has("create-invoice")).toBe(true);
    expect(operationIds.has("Download-invoice-pdf")).toBe(true);
    expect(MCP_TOOLS.filter((tool) => tool.method === "GET")).toHaveLength(92);
  });

  test("tool names are unique snake_case identifiers", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(127);
    for (const name of names) {
      expect(name).toMatch(/^[a-z0-9_]+$/);
    }
    expect(names).toContain("list_bills");
    expect(names).toContain("download_invoice_pdf");
  });

  test("get_bill handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "b1", totalAmount: 10 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_bill");
    if (!tool) {
      throw new Error("get_bill tool missing");
    }
    const result = await tool.handler({ path: { companyId: "c1", billId: "b1" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ id: "b1", totalAmount: 10 }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/companies/c1/data/bills/b1");
  });

  test("create_invoice forwards the payload as a JSON POST body", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "i1" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "create_invoice");
    if (!tool) {
      throw new Error("create_invoice tool missing");
    }
    const result = await tool.handler({
      path: { companyId: "c1", connectionId: "cn1" },
      body: { number: "OIT00546" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe(JSON.stringify({ number: "OIT00546" }));
  });

  test("strict schemas reject missing path params and unknown query params", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const missingPath = await server.callTool("list_bills", {});
    expect(missingPath.isError).toBe(true);
    const unknownQuery = await server.callTool("list_bills", {
      path: { companyId: "c1" },
      query: { bogus: 1 },
    });
    expect(unknownQuery.isError).toBe(true);
  });

  test("handlers report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("get_tax_rate", {
      path: { companyId: "c1", taxRateId: "t1" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("multipart tools require the file payload", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("upload_bill_attachments", {
      path: { companyId: "c1", connectionId: "cn1", billId: "b1" },
    });
    expect(invalid.isError).toBe(true);
    const valid = await server.callTool("upload_bill_attachments", {
      path: { companyId: "c1", connectionId: "cn1", billId: "b1" },
      file: { content: "data" },
    });
    expect(valid.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
  });

  test("unknown tools return an error result while listTools covers all tools", async () => {
    const { fetch } = mockFetch(() => json({ results: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(127);
    expect(server.name).toBe("apisguru-apis-codat.io-accounting-2.1.0-openapi");
    expect(server.version).toBe("2.1.0");
  });
});
