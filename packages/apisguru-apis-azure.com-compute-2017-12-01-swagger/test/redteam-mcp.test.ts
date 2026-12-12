import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { stripPollutedKeys } from "../src/guards";

const SECRET = "mcp-secret-token-value";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function toolFor(operationId: string) {
  const tool = MCP_TOOLS.find((entry) => entry.operationId === operationId);
  if (!tool) {
    throw new Error(`Missing MCP tool for ${operationId}`);
  }
  return tool;
}

describe("redteam MCP: schema hardening", () => {
  test("rejects prototype-polluting bodies", () => {
    const tool = toolFor("VirtualMachines_CreateOrUpdate");
    const attack = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    const parsed = tool.inputSchema.safeParse({ resourceGroupName: "rg", vmName: "vm", body: attack });
    expect(parsed.success).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("strips polluted keys from otherwise valid input", () => {
    const attack = JSON.parse('{"location":"westus","__proto__":{"polluted":true}}') as Record<string, unknown>;
    const cleaned = stripPollutedKeys(attack);
    expect(Object.keys(cleaned)).toEqual(["location"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects path parameters containing traversal or separators", () => {
    const tool = toolFor("VirtualMachines_Get");
    for (const attack of ["../other", "a/b", "a\\b", "bad\u0000value"]) {
      expect(tool.inputSchema.safeParse({ resourceGroupName: attack, vmName: "vm" }).success).toBe(false);
    }
    expect(tool.inputSchema.safeParse({ resourceGroupName: "rg", vmName: "vm" }).success).toBe(true);
  });

  test("bounds path parameter length", () => {
    const tool = toolFor("VirtualMachines_Get");
    expect(tool.inputSchema.safeParse({ resourceGroupName: "rg", vmName: "v".repeat(300) }).success).toBe(false);
  });

  test("rejects query names with control characters and keeps plain ones", () => {
    const tool = toolFor("Operations_List");
    const query = JSON.parse('{"a\\r\\nb":"1"}') as Record<string, string>;
    expect(tool.inputSchema.safeParse({ query }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ query: { "$top": 5, "$filter": "name eq 'x'" } }).success).toBe(true);
  });

  test("rejects deeply nested bodies quickly", () => {
    const tool = toolFor("VirtualMachines_CreateOrUpdate");
    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 80; i += 1) {
      deep = { nested: deep };
    }
    const started = Date.now();
    expect(tool.inputSchema.safeParse({ resourceGroupName: "rg", vmName: "vm", body: deep }).success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("handler refuses polluted input before calling the network", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      return json({});
    };
    const tools = createMcpTools(new OrchidClient({ fetch: fetchImpl, subscriptionId: "sub" }));
    const tool = tools.find((entry) => entry.operationId === "VirtualMachines_CreateOrUpdate");
    if (!tool) {
      throw new Error("VirtualMachines_CreateOrUpdate tool missing");
    }
    const attack = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    const result = await tool.handler({ resourceGroupName: "rg", vmName: "vm", body: attack });
    expect(result.isError).toBe(true);
    expect(calls).toBe(0);
  });
});

describe("redteam MCP: token handling", () => {
  test("error results never echo the token", async () => {
    const fetchImpl: FetchLike = async () => json({ error: { message: `Bearer ${SECRET} rejected` } }, 403);
    const server = createMcpServer(new OrchidClient({ fetch: fetchImpl, token: SECRET, maxRetries: 0 }));
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    const text = result.content.map((block) => block.text).join(" ");
    expect(text).not.toContain(SECRET);
    expect(text.startsWith("403:")).toBe(true);
  });

  test("unknown tool names are redacted", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: async () => json({}) }));
    const result = await server.callTool(`https://user:${SECRET}@evil.test`, {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(SECRET);
  });

  test("tools stay bound to the client that created them", async () => {
    const recorded: (string | null)[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      recorded.push(new Headers(init?.headers).get("Authorization"));
      return json({ value: [] });
    };
    const tools = createMcpTools(new OrchidClient({ fetch: fetchImpl, token: SECRET }));
    const tool = tools.find((entry) => entry.operationId === "Operations_List");
    if (!tool) {
      throw new Error("Operations_List tool missing");
    }
    await tool.handler({});
    expect(recorded).toEqual([`Bearer ${SECRET}`]);
  });

  test("concurrent MCP calls never mix tokens between clients", async () => {
    const seen: string[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      const auth = new Headers(init?.headers).get("Authorization") ?? "";
      seen.push(auth);
      await new Promise((resolve) => setTimeout(resolve, 1));
      return json({ ok: true });
    };
    const first = createMcpServer(new OrchidClient({ fetch: fetchImpl, token: `${SECRET}-a` }));
    const second = createMcpServer(new OrchidClient({ fetch: fetchImpl, token: `${SECRET}-b` }));
    await Promise.all([
      first.callTool("operations_list", {}),
      second.callTool("operations_list", {}),
      first.callTool("operations_list", {}),
    ]);
    expect(seen.filter((entry) => entry === `Bearer ${SECRET}-a`)).toHaveLength(2);
    expect(seen.filter((entry) => entry === `Bearer ${SECRET}-b`)).toHaveLength(1);
  });
});
