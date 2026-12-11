import { describe, expect, test } from "bun:test";
import { AccountServiceClient, SDK_ENDPOINTS, type JsonObject } from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";
import { BASE, json, mockFetch } from "./helpers";

interface StatefulServer {
  counts: Map<string, number>;
}

/** Behaviour that changes per request, keyed by path. */
function statefulResponder(server: StatefulServer) {
  return (call: { url: string }): Response => {
    const path = new URL(call.url).pathname.replace("/cal/services/Account/v6", "");
    const seen = (server.counts.get(path) ?? 0) + 1;
    server.counts.set(path, seen);
    if (seen === 1) {
      return json({ resultCode: "Received", path }, 503);
    }
    return json({ resultCode: "Success", path, attempts: seen });
  };
}

describe("MCP tool surface", () => {
  test("covers exactly the SDK endpoint surface", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`))).toEqual(
      new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`))
    );
  });

  test("every tool has a description, a Zod schema and a handler", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.description.length).toBeGreaterThan(10);
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("listTools mirrors MCP_TOOLS", () => {
    const listed = listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    expect(listed.map((entry) => entry.name)).toEqual(MCP_TOOLS.map((tool) => tool.name));
  });

  test("schemas reject empty and non-object payloads", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
      expect(tool.inputSchema.safeParse("payload").success).toBe(false);
      expect(tool.inputSchema.safeParse({ accountHolderCode: "AH1" }).success).toBe(true);
    }
  });

  test("findTool returns undefined for unknown names", () => {
    expect(findTool("missingTool")).toBeUndefined();
    expect(findTool("closeAccount")?.path).toBe("/closeAccount");
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("nope", { a: 1 })).rejects.toThrow(/Unknown MCP tool/);
  });

  test("validation happens before the network call", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AccountServiceClient({ fetch });
    await expect(callTool("closeAccount", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });
});

describe("MCP dispatch against a stateful mock", () => {
  test("every handler reaches its own endpoint and recovers from a 503", async () => {
    const server: StatefulServer = { counts: new Map() };
    const { fetch, calls } = mockFetch(statefulResponder(server));
    const client = new AccountServiceClient({ fetch, maxRetries: 2 });

    for (const tool of MCP_TOOLS) {
      const input: JsonObject = { probe: tool.name };
      const result = (await tool.handler(input, client)) as JsonObject;
      expect(result.resultCode).toBe("Success");
      expect(result.path).toBe(tool.path);
    }

    expect(calls).toHaveLength(MCP_TOOLS.length * 2);
    expect(calls.map((call) => new URL(call.url).pathname.replace("/cal/services/Account/v6", ""))).toEqual(
      MCP_TOOLS.flatMap((tool) => [tool.path, tool.path])
    );
  });

  test("callTool routes through the client for a single tool", async () => {
    const { fetch, calls } = mockFetch(() => json({ accountCode: "AC1" }));
    const client = new AccountServiceClient({ fetch });

    const result = await callTool("updateAccount", { accountCode: "AC1" }, client);

    expect((result as JsonObject).accountCode).toBe("AC1");
    expect(calls[0]?.url).toBe(`${BASE}/updateAccount`);
  });

  test("shared client is created lazily and reused", async () => {
    const { getSharedClient } = await import("../src/mcp");
    expect(getSharedClient()).toBe(getSharedClient());
  });
});
