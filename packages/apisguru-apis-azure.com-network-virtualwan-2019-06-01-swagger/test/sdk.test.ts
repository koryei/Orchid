import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, toolName } from "../src/mcp";
import { ENDPOINT_ROWS, pathParamNames } from "../src/endpoints/index";

const SUB_ID = "sub-0001";
const RG = "rg1";
const GATEWAY = "gw1";

interface Recorded {
  method: string;
  pathname: string;
  search: URLSearchParams;
  headers: Headers;
}

const calls: Recorded[] = [];
let server: ReturnType<typeof Bun.serve> | null = null;
let baseUrl = "";

const GATEWAY_BODY = {
  name: GATEWAY,
  id: `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Network/vpnGateways/${GATEWAY}`,
  type: "Microsoft.Network/vpnGateways",
};

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      calls.push({
        method: request.method,
        pathname: url.pathname,
        search: url.searchParams,
        headers: new Headers(request.headers),
      });
      if (url.pathname.endsWith("/reset")) {
        return Response.json({ status: "resetting" });
      }
      if (url.pathname.includes("/vpnSites")) {
        return Response.json({ value: [] });
      }
      return Response.json(GATEWAY_BODY);
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server?.stop(true);
});

function client(extra: Record<string, unknown> = {}): OrchidClient {
  return new OrchidClient({ baseUrl, subscriptionId: SUB_ID, maxRetries: 0, ...extra });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(ENDPOINT_ROWS.length);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(ENDPOINT_ROWS.length);
    expect(SDK_ENDPOINTS.some((entry) => entry.operationId === "VpnGateways_Reset")).toBe(true);
    expect(SDK_ENDPOINTS.some((entry) => entry.path.endsWith("/vpnSiteLinks/{vpnSiteLinkName}"))).toBe(true);
  });

  test("path parameters are derived from the template", () => {
    expect(pathParamNames("/a/{x}/b/{y}/{x}")).toEqual(["x", "y"]);
    expect(pathParamNames("/plain")).toEqual([]);
  });
});

describe("OrchidClient against a live mock server", () => {
  test("dispatches VpnGateways_Get with api-version and bearer auth", async () => {
    const gatewayPath = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Network/vpnGateways/${GATEWAY}`;
    const result = await client({ accessToken: "token-abc" }).call<{ name: string }>("VpnGateways_Get", {
      pathParams: { resourceGroupName: RG, gatewayName: GATEWAY },
    });
    expect(result.name).toBe(GATEWAY);
    const last = calls[calls.length - 1];
    expect(last?.method).toBe("GET");
    expect(last?.pathname).toBe(gatewayPath);
    expect(last?.search.get("api-version")).toBe("2019-06-01");
    expect(last?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(last?.headers.get("Accept")).toBe("application/json");
  });

  test("dispatches VpnGateways_Reset as a POST without a body", async () => {
    const result = await client().call<{ status: string }>("VpnGateways_Reset", {
      pathParams: { resourceGroupName: RG, gatewayName: GATEWAY },
    });
    expect(result.status).toBe("resetting");
    const last = calls[calls.length - 1];
    expect(last?.method).toBe("POST");
    expect(last?.pathname.endsWith("/vpnGateways/gw1/reset")).toBe(true);
  });

  test("callPath locates the row by method and path template", async () => {
    const template = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnSites";
    const result = await client().callPath<{ value: unknown[] }>("GET", template);
    expect(Array.isArray(result.value)).toBe(true);
    expect(calls[calls.length - 1]?.pathname).toBe(`/subscriptions/${SUB_ID}/providers/Microsoft.Network/vpnSites`);
  });

  test("unknown operations are rejected before any network call", async () => {
    const before = calls.length;
    await expect(client().call("Nope_Unknown")).rejects.toThrow("Unknown operationId");
    await expect(client().callPath("GET", "/nope")).rejects.toThrow("Unknown endpoint");
    expect(calls.length).toBe(before);
  });

  test("surfaces ApiError with status and body for a 404", async () => {
    const notFound: FetchLike = async () =>
      Response.json({ code: "NotFound", message: "missing" }, { status: 404 });
    const error = await client({ fetch: notFound })
      .call("VpnGateways_Get", { pathParams: { resourceGroupName: RG, gatewayName: GATEWAY } })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ code: "NotFound", message: "missing" });
    }
  });

  test("rejects traversal, missing parameters and non-http base URLs", () => {
    const c = client();
    expect(() => c.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => c.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(ENDPOINT_ROWS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ bogusField: 1 }).success).toBe(false);
    }
    const names = new Set(MCP_TOOLS.map((tool) => tool.name));
    expect(names.size).toBe(MCP_TOOLS.length);
    expect(toolName("P2sVpnGateways_GetP2sVpnConnectionHealth")).toBe("p2s_vpn_gateways_get_p2s_vpn_connection_health");
  });

  test("handler validates input and executes the SDK call", async () => {
    const tools = createMcpTools(createClient({ baseUrl, subscriptionId: SUB_ID, maxRetries: 0 }));
    const tool = tools.find((entry) => entry.operationId === "VpnGateways_ListByResourceGroup");
    if (!tool) {
      throw new Error("tool missing");
    }
    const invalid = await tool.handler({ resourceGroupName: RG });
    expect(invalid.isError).toBe(true);
    const ok = await tool.handler({ subscriptionId: SUB_ID, resourceGroupName: RG });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(ok.content[0]?.text ?? "{}").name).toBe(GATEWAY);
  });

  test("server.callTool dispatches by name and reports unknown tools", async () => {
    const mcp = createMcpServer(createClient({ baseUrl, subscriptionId: SUB_ID, maxRetries: 0 }));
    expect(mcp.listTools()).toHaveLength(ENDPOINT_ROWS.length);
    const result = await mcp.callTool("vpn_gateways_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
      gatewayName: GATEWAY,
    });
    expect(result.isError).toBeUndefined();
    const unknown = await mcp.callTool("no_such_tool", {});
    expect(unknown.isError).toBe(true);
  });
});
