import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools, inspectInput } from "../src/mcp";

const PLACEHOLDER = /\{(\w+)\}/g;

function paramsFor(template: string): Record<string, string> {
  const params: Record<string, string> = {};
  for (const match of template.matchAll(PLACEHOLDER)) {
    const name = match[1] ?? "";
    params[name] = `${name}-value`;
  }
  return params;
}

function stubFetch(): FetchLike {
  return async () =>
    new Response(JSON.stringify({ value: [] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
}

describe("MCP input schemas", () => {
  test("every tool requires each path parameter of its route", () => {
    for (const tool of MCP_TOOLS) {
      const full = paramsFor(tool.path);
      expect(tool.inputSchema.safeParse(full).success).toBe(true);
      for (const name of Object.keys(full)) {
        const partial: Record<string, string> = { ...full };
        delete partial[name];
        expect(tool.inputSchema.safeParse(partial).success).toBe(false);
      }
    }
  });

  test("apiVersion is optional and bounded on every tool", () => {
    for (const tool of MCP_TOOLS) {
      const full = paramsFor(tool.path);
      expect(tool.inputSchema.safeParse({ ...full, apiVersion: "2017-10-12" }).success).toBe(true);
      expect(tool.inputSchema.safeParse({ ...full, apiVersion: "x".repeat(65) }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ ...full, apiVersion: "bad\r\nversion" }).success).toBe(false);
    }
  });

  test("only body methods accept a body field", () => {
    for (const tool of MCP_TOOLS) {
      const full = paramsFor(tool.path);
      const parsed = tool.inputSchema.safeParse({ ...full, body: { a: 1 } });
      const carriesBody = tool.method === "POST" || tool.method === "PUT" || tool.method === "PATCH";
      expect(parsed.success).toBe(carriesBody);
    }
  });

  test("path parameters reject traversal and control characters", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "profiles_get");
    if (!tool) {
      throw new Error("profiles_get tool missing");
    }
    const base = { subscriptionId: "sub", resourceGroupName: "RG", profileName: "profile1" };
    expect(tool.inputSchema.safeParse(base).success).toBe(true);
    expect(tool.inputSchema.safeParse({ ...base, profileName: "../../etc" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...base, profileName: "a/b" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...base, profileName: "bad\u0000name" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...base, profileName: "" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...base, profileName: "x".repeat(257) }).success).toBe(false);
  });

  test("stray fields are rejected by the strict object schema", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ ...paramsFor(tool.path), stray: 1 }).success).toBe(false);
    }
  });
});

describe("inspectInput", () => {
  test("accepts absent and plain objects", () => {
    expect(inspectInput(undefined).ok).toBe(true);
    expect(inspectInput(null).ok).toBe(true);
    expect(inspectInput({ subscriptionId: "sub" }).ok).toBe(true);
  });

  test("rejects scalars, hostile keys and unserializable input", () => {
    expect(inspectInput("text").ok).toBe(false);
    expect(inspectInput(JSON.parse('{"__proto__":{"x":1}}')).ok).toBe(false);
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    expect(inspectInput(cyclic).ok).toBe(false);
  });
});

describe("MCP server dispatch", () => {
  test("callTool rejects hostile input before the SDK call", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: stubFetch() }));
    const result = await server.callTool("profiles_get", JSON.parse('{"__proto__":{"x":1}}'));
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("prototype-polluting");
  });

  test("callTool reports unknown tools and lists every tool", async () => {
    const server = MCP_SERVER;
    const unknown = await server.callTool("no_such_tool", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools().map((tool) => tool.name)).toEqual(MCP_TOOLS.map((tool) => tool.name));
  });

  test("a body method forwards its JSON payload", async () => {
    const sent: string[] = [];
    const fetch: FetchLike = async (_input, init) => {
      sent.push(typeof init?.body === "string" ? init.body : "");
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "origins_update");
    if (!tool) {
      throw new Error("origins_update tool missing");
    }
    const result = await tool.handler({ ...paramsFor(tool.path), body: { properties: { httpPort: 80 } } });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(sent[0] ?? "{}")).toEqual({ properties: { httpPort: 80 } });
  });

  test("a non-body method sends no payload", async () => {
    const sent: Array<string | undefined> = [];
    const fetch: FetchLike = async (_input, init) => {
      sent.push(typeof init?.body === "string" ? init.body : undefined);
      return new Response(null, { status: 204 });
    };
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "endpoints_stop");
    if (!tool) {
      throw new Error("endpoints_stop tool missing");
    }
    const result = await tool.handler(paramsFor(tool.path));
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(sent[0]).toBeUndefined();
  });
});
