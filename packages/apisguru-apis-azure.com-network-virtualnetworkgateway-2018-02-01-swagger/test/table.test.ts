import { describe, expect, test } from "bun:test";
import { OPS, BODY } from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetworkgateway-2018-02-01-swagger/routes";
import { SDK_ENDPOINTS, VirtualNetworkGatewayClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpTools } from "../src/mcp";

const SUB = "11111111-2222-3333-4444-555555555555";
const RG = "rg1";
const RESOURCE = "resource-1";

interface Recorded {
  readonly url: URL;
  readonly method: string;
  readonly body: string | undefined;
}

function recordingFetch(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: (init?.method ?? "GET").toUpperCase(),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

function expand(template: string): string {
  return template
    .replace("{subscriptionId}", SUB)
    .replace("{resourceGroupName}", RG)
    .replace(/\{([^}]+)\}/g, RESOURCE);
}

function bodyFor(name: string): Record<string, unknown> {
  if (name === "setSharedKey") return { value: "AzureAbc123" };
  if (name === "resetSharedKey") return { keyLength: 32 };
  return {};
}

describe("table-driven dispatch", () => {
  test("every tool issues the method, path, query and body of its row", async () => {
    expect(MCP_TOOLS).toHaveLength(OPS.length);
    for (const [index, row] of OPS.entries()) {
      const [, path, , name, param, query, mode] = row;
      const { fetch, calls } = recordingFetch();
      const client = new VirtualNetworkGatewayClient({ fetch });
      const tool = createMcpTools(client)[index];
      if (tool === undefined) throw new Error("missing tool");
      const input: Record<string, unknown> = { subscriptionId: SUB, resourceGroupName: RG };
      if (param) input[param] = RESOURCE;
      if (query) input[query] = "10.0.0.1";
      const wantsBody = mode !== undefined && (mode & BODY) !== 0;
      if (wantsBody) input.body = bodyFor(name);
      expect(tool.path).toBe(path);
      const result = await tool.handler(input);
      expect(`${tool.name}: ${result.isError === true ? (result.content[0]?.text ?? "") : "ok"}`).toBe(
        `${tool.name}: ok`
      );
      const call = calls[0];
      if (call === undefined) throw new Error(`no request for ${tool.name}`);
      expect(call.method).toBe(tool.method);
      expect(call.url.pathname).toBe(expand(path));
      expect(call.url.searchParams.get("api-version")).toBe("2018-02-01");
      if (query) expect(call.url.searchParams.get(query)).toBe("10.0.0.1");
      if (wantsBody) expect(call.body).toBe(JSON.stringify(bodyFor(name)));
    }
  });

  test("the published tool names are unique and cover every endpoint", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
  });

  test("every schema requires each path placeholder of its row", () => {
    for (const tool of MCP_TOOLS) {
      const placeholders = [...tool.path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1]);
      const complete: Record<string, string> = {};
      for (const placeholder of placeholders) {
        if (placeholder !== undefined) complete[placeholder] = "value-1";
      }
      for (const placeholder of placeholders) {
        if (placeholder === undefined) continue;
        const partial = { ...complete };
        delete partial[placeholder];
        expect(tool.inputSchema.safeParse(partial).success).toBe(false);
      }
    }
  });

  test("unknown parameters are rejected by every strict schema", () => {
    for (const tool of MCP_TOOLS) {
      const input: Record<string, unknown> = { subscriptionId: SUB, resourceGroupName: RG, unexpected: 1 };
      for (const match of tool.path.matchAll(/\{([^}]+)\}/g)) {
        const name = match[1];
        if (name !== undefined) {
          input[name] = name === "subscriptionId" ? SUB : name === "resourceGroupName" ? RG : RESOURCE;
        }
      }
      expect(tool.inputSchema.safeParse(input).success).toBe(false);
    }
  });

  test("path parameters are encoded and missing ones are rejected", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new VirtualNetworkGatewayClient({ fetch });
    await client.getGateway(SUB, RG, "name with space");
    expect(calls[0]?.url.pathname.endsWith("/virtualNetworkGateways/name%20with%20space")).toBe(true);
    await expect(client.getGateway(SUB, RG, "")).rejects.toThrow("Missing path parameter");
  });
});
