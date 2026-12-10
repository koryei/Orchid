import { describe, expect, test } from "bun:test";
import {
  JSON_RPC_INVALID_PARAMS,
  JSON_RPC_METHOD_NOT_FOUND,
  MCP_PROTOCOL_VERSION,
  MCP_TOOLS,
  handleJsonRpc,
  listMcpTools,
} from "../src/mcp.js";
import * as jsonRpc from "../src/.scratch.js";

const BASE_INPUT = {
  apiKey: "test-api-key",
  clientId: "test-client-id",
  txnId: "f7f1469c-29b0-4325-9dfc-c567200a70f7",
  format: "pdf" as const,
  PolicyNo: "1234567890",
  Verification: "EngineNumber",
  Val: "MH01AB1234",
};

function pdfResponse(): Response {
  return new Response("%PDF-1.4\n%%EOF\n", {
    status: 200,
    headers: { "Content-Type": "application/pdf" },
  });
}

function jsonRpcFacade(): typeof jsonRpc {
  return jsonRpc;
}

describe("MCP JSON-RPC bridge", () => {
  test("initialize advertises the protocol version and server info", async () => {
    const res = await handleJsonRpc({ jsonrpc: "2.0", id: 1, method: "initialize" });
    expect(res.id).toBe(1);
    expect(res.error).toBeUndefined();
    const result = res.result as {
      protocolVersion: string;
      serverInfo: { name: string };
      capabilities: { tools: unknown };
    };
    expect(result.protocolVersion).toBe(MCP_PROTOCOL_VERSION);
    expect(result.serverInfo.name).toBe("kotakgeneralinsurance-mcp");
    expect(result.capabilities.tools).toEqual({});
  });

  test("tools/list exposes every endpoint tool with a Zod schema", async () => {
    const res = await handleJsonRpc({ jsonrpc: "2.0", id: "list", method: "tools/list" });
    expect(res.id).toBe("list");
    const tools = (res.result as { tools: { name: string; inputSchema: unknown }[] }).tools;
    expect(tools.length).toBe(MCP_TOOLS.length);
    expect(tools.map((t) => t.name)).toEqual(MCP_TOOLS.map((t) => t.name));
    for (const tool of tools) {
      expect(typeof (tool.inputSchema as { safeParse?: unknown }).safeParse).toBe("function");
    }
  });

  test("listMcpTools returns the registered tool set", () => {
    const tools = listMcpTools();
    expect(tools.length).toBe(6);
    expect(tools.map((t) => t.path)).toEqual(MCP_TOOLS.map((t) => t.path));
  });

  test("tools/call rejects an unknown tool name", async () => {
    const res = await handleJsonRpc({
      jsonrpc: "2.0",
      id: 2,
      method: "tools/call",
      params: { name: "nope", arguments: {} },
    });
    expect(res.error?.code).toBe(JSON_RPC_INVALID_PARAMS);
    expect(res.error?.message).toContain("Unknown tool");
  });

  test("tools/call rejects arguments that fail the strict schema", async () => {
    const res = await handleJsonRpc({
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: { name: "get_car_insurance_certificate", arguments: { ...BASE_INPUT, txnId: "bad" } },
    });
    expect(res.error?.code).toBe(JSON_RPC_INVALID_PARAMS);
  });

  test("tools/call executes the handler against a mock transport", async () => {
    const tool = MCP_TOOLS[0];
    expect(tool).toBeDefined();
    if (!tool) return;
    const mocked = {
      ...tool,
      handler: async (): Promise<Awaited<ReturnType<typeof tool.handler>>> => {
        const response = await Promise.resolve(pdfResponse());
        return {
          contentType: response.headers.get("content-type") ?? "",
          bytes: new Uint8Array(await response.arrayBuffer()),
          text: "",
          status: response.status,
          headers: response.headers,
        };
      },
    };
    const res = await handleJsonRpc(
      {
        jsonrpc: "2.0",
        id: 4,
        method: "tools/call",
        params: { name: tool.name, arguments: BASE_INPUT },
      },
      [mocked]
    );
    expect(res.error).toBeUndefined();
    const content = (res.result as { content: { type: string; text: string }[] }).content;
    expect(content[0]?.type).toBe("text");
    expect(content[0]?.text).toContain("status=200");
  });

  test("tools/call surfaces handler failures as a JSON-RPC error", async () => {
    const tool = MCP_TOOLS[0];
    if (!tool) return;
    const failing = {
      ...tool,
      handler: async (): Promise<never> => {
        throw new Error("upstream exploded");
      },
    };
    const res = await handleJsonRpc(
      {
        jsonrpc: "2.0",
        id: 5,
        method: "tools/call",
        params: { name: tool.name, arguments: BASE_INPUT },
      },
      [failing]
    );
    expect(res.error?.message).toBe("upstream exploded");
  });

  test("unknown methods produce a method-not-found error", async () => {
    const res = await handleJsonRpc({ jsonrpc: "2.0", id: 6, method: "resources/list" });
    expect(res.error?.code).toBe(JSON_RPC_METHOD_NOT_FOUND);
    expect(res.id).toBe(6);
  });

  test("a malformed envelope is rejected without an id", async () => {
    const res = await handleJsonRpc({
      jsonrpc: "1.0" as "2.0",
      method: "initialize",
    });
    expect(res.id).toBeNull();
    expect(res.error?.code).toBe(-32600);
  });

  test("the JSON-RPC facade re-exports the protocol surface", () => {
    const facade = jsonRpcFacade();
    expect(facade.MCP_PROTOCOL_VERSION).toBe(MCP_PROTOCOL_VERSION);
    expect(facade.handleJsonRpc).toBe(handleJsonRpc);
    expect(facade.listMcpTools).toBe(listMcpTools);
    expect(facade.JSON_RPC_METHOD_NOT_FOUND).toBe(JSON_RPC_METHOD_NOT_FOUND);
  });
});
