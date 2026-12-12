import { describe, expect, test } from "bun:test";
import { ApiError } from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetworkgateway-2019-07-01-swagger/errors";
import { OrchidClient, SDK_ENDPOINTS, UnsafeInputError, type FetchLike } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

const SUB = "00000000-0000-0000-0000-000000000000";

type OpParams = Parameters<OrchidClient["op"]>[1];

const VALUES: Record<string, string> = {
  subscriptionId: SUB,
  resourceGroupName: "rg1",
  virtualNetworkGatewayConnectionName: "connS2S",
  virtualNetworkGatewayName: "vpngw",
  localNetworkGatewayName: "lgw",
};

/** Fill every `{name}` placeholder of a template with a realistic value. */
function paramsFor(path: string): OpParams {
  const params: Record<string, string> = {};
  for (const match of path.matchAll(/\{(\w+)\}/g)) {
    const name = match[1] ?? "";
    params[name] = VALUES[name] ?? name;
  }
  return params as unknown as OpParams;
}

/** The path a correct dispatch must produce for a template. */
function expectedPath(path: string): string {
  return path.replace(/\{(\w+)\}/g, (_match, name: string) => encodeURIComponent(VALUES[name] ?? name));
}

describe("table-driven dispatch", () => {
  test("every table row sends its documented method and path", async () => {
    const calls: { method: string; path: string }[] = [];
    const fetchImpl: FetchLike = async (input, init) => {
      calls.push({ method: init?.method ?? "GET", path: new URL(String(input)).pathname });
      return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
    };
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB });
    for (let index = 0; index < SDK_ENDPOINTS.length; index += 1) {
      const endpoint = SDK_ENDPOINTS[index];
      if (!endpoint) throw new Error("missing endpoint");
      await client.op(index, paramsFor(endpoint.path));
      expect(calls[index]?.method).toBe(endpoint.method);
      expect(calls[index]?.path).toBe(expectedPath(endpoint.path));
    }
    expect(calls).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("every MCP tool is unique and bound to one endpoint", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    MCP_TOOLS.forEach((tool, index) => {
      const endpoint = SDK_ENDPOINTS[index];
      expect(tool.method).toBe(endpoint?.method ?? "");
      expect(tool.path).toBe(endpoint?.path ?? "");
      expect(tool.operationId).toBe(endpoint?.operationId ?? "");
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    });
  });

  test("optional query parameters are only sent when provided", async () => {
    const urls: URL[] = [];
    const fetchImpl: FetchLike = async (input) => {
      urls.push(new URL(String(input)));
      return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
    };
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB });
    const params = { resourceGroupName: "rg1", virtualNetworkGatewayName: "vpngw" };
    await client.getBgpPeerStatus(params);
    await client.getBgpPeerStatus(params, "10.0.0.1");
    await client.resetVirtualNetworkGateway(params, "1.2.3.4");
    expect(urls[0]?.searchParams.has("peer")).toBe(false);
    expect(urls[1]?.searchParams.get("peer")).toBe("10.0.0.1");
    expect(urls[2]?.searchParams.get("gatewayVip")).toBe("1.2.3.4");
    expect(urls[2]?.searchParams.get("api-version")).toBe("2019-07-01");
  });
});

describe("shared error module", () => {
  test("client failures and guards use the shared error classes", async () => {
    const failing: FetchLike = async () => new Response("{}", { status: 500 });
    const client = new OrchidClient({ fetch: failing, maxRetries: 0, subscriptionId: SUB });
    const error = await client.listConnections({ resourceGroupName: "rg1" }).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect(() => client.buildUrl("../escape")).toThrow(UnsafeInputError);
  });
});
