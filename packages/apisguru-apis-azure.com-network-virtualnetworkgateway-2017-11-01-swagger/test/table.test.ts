/**
 * Table-driven coverage of every operation row.
 *
 * The hand-written suites exercise a handful of endpoints; these tests walk
 * the whole operation table so a row that stops generating a tool schema, a
 * dispatcher or a query parameter is caught immediately.
 */
import { describe, expect, test } from "bun:test";
import { OrchidClient, ROWS, SDK_ENDPOINTS, TPL, methodName, pathNames, toolName } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import type { FetchLike } from "../src/client";

const RG = { subscriptionId: "sub", resourceGroupName: "rg1" };
const CONN = { ...RG, virtualNetworkGatewayConnectionName: "conn1" };
const GW = { ...RG, virtualNetworkGatewayName: "vpngw1" };

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function recordingFetch(body: unknown = { value: [] }): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: new URL(input instanceof Request ? input.url : String(input)).toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return new Response(JSON.stringify(body), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

/** Minimal valid JSON body of every operation that accepts one. */
const MINIMAL_BODY: Readonly<Record<string, unknown>> = {
  VirtualNetworkGatewayConnections_UpdateTags: { tags: { a: "b" } },
  VirtualNetworkGatewayConnections_CreateOrUpdate: {
    properties: { connectionType: "IPsec", virtualNetworkGateway1: { properties: {} } },
  },
  VirtualNetworkGatewayConnections_SetSharedKey: { value: "k" },
  VirtualNetworkGatewayConnections_ResetSharedKey: { keyLength: 12 },
  VirtualNetworkGateways_VpnDeviceConfigurationScript: {},
  LocalNetworkGateways_UpdateTags: {},
  LocalNetworkGateways_CreateOrUpdate: { properties: {} },
  VirtualNetworkGateways_UpdateTags: {},
  VirtualNetworkGateways_CreateOrUpdate: { properties: {} },
  VirtualNetworkGateways_Generatevpnclientpackage: {},
  VirtualNetworkGateways_GenerateVpnProfile: {},
};

/** Minimal valid input of a tool: path parameters, extra query and body. */
function minimalInput(tool: (typeof MCP_TOOLS)[number]): Record<string, unknown> {
  const input: Record<string, unknown> = {};
  for (const name of pathNames(tool.path)) {
    input[name] = name === "subscriptionId" ? "sub" : `${name}1`;
  }
  const shape = (tool.inputSchema as unknown as { shape: Record<string, unknown> }).shape;
  if (shape["peer"] !== undefined) {
    input["peer"] = "10.1.0.1";
  }
  if (shape["body"] !== undefined) {
    input["body"] = MINIMAL_BODY[tool.operationId];
  }
  return input;
}

describe("operation table", () => {
  test("every row yields a unique SDK method and a unique MCP tool name", () => {
    const methods = ROWS.map((row) => methodName(row[0]));
    const tools = ROWS.map((row) => toolName(row[0]));
    expect(new Set(methods).size).toBe(ROWS.length);
    expect(new Set(tools).size).toBe(ROWS.length);
    expect(tools.every((name) => /^[a-z0-9_]+$/.test(name))).toBe(true);
    expect(methods.every((name) => /^[a-z][A-Za-z0-9]*$/.test(name))).toBe(true);
  });

  test("the manifest is derived from the rows without duplicates", () => {
    expect(SDK_ENDPOINTS).toHaveLength(ROWS.length);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(ROWS.length);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.path.startsWith(TPL))).toBe(true);
  });

  test("every MCP tool schema rejects a missing path parameter", () => {
    for (const tool of MCP_TOOLS) {
      const names = pathNames(tool.path);
      const full = minimalInput(tool);
      for (const missing of names) {
        const input: Record<string, unknown> = { ...full };
        delete input[missing];
        expect(tool.inputSchema.safeParse(input).success).toBe(false);
      }
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("every MCP tool schema accepts its minimal input and reaches the SDK", async () => {
    const { fetch, calls } = recordingFetch();
    const server = createMcpServer(new OrchidClient({ fetch }));
    for (const tool of MCP_TOOLS) {
      const input = minimalInput(tool);
      const result = await server.callTool(tool.name, input);
      if (result.isError) {
        throw new Error(`${tool.name} failed: ${result.content[0]?.text ?? ""}`);
      }
    }
    expect(calls).toHaveLength(28);
    expect(calls.every((call) => call.headers.get("Accept") === "application/json")).toBe(true);
  });

  test("a body tool rejects a wrong-typed body", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "VirtualNetworkGatewayConnections_ResetSharedKey");
    if (!tool) {
      throw new Error("reset shared key tool missing");
    }
    expect(tool.inputSchema.safeParse({ ...CONN, body: { keyLength: "12" } }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...CONN, body: { keyLength: 12 } }).success).toBe(true);
  });
});

describe("generic dispatcher", () => {
  test("resolves nested and collection paths for every row", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch });
    const callable = client as unknown as Record<string, (params: object, body?: unknown) => Promise<unknown>>;
    for (const row of ROWS) {
      const params: Record<string, string> = { ...RG };
      for (const name of pathNames(TPL + row[2])) {
        params[name] = name === "subscriptionId" ? "sub" : name === "resourceGroupName" ? "rg1" : `${name}1`;
      }
      if (row[3] === 2) {
        params["peer"] = "10.1.0.1";
      }
      if (row[3] === 3) {
        params["gatewayVip"] = "10.2.0.4";
      }
      const method = callable[methodName(row[0])];
      if (method === undefined) {
        throw new Error(`missing dispatcher for ${row[0]}`);
      }
      await method(params, row[3] === 1 ? { value: "k" } : undefined);
    }
    expect(calls).toHaveLength(ROWS.length);
    for (let index = 0; index < ROWS.length; index += 1) {
      const row = ROWS[index];
      const call = calls[index];
      if (row === undefined || call === undefined) {
        throw new Error("call/row mismatch");
      }
      const url = new URL(call.url);
      expect(call.method).toBe(row[1]);
      expect(url.pathname.startsWith("/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network")).toBe(true);
      expect(url.pathname).not.toContain("{");
      expect(url.searchParams.get("api-version")).toBe("2017-11-01");
    }
  });

  test("body rows send JSON and body-less rows send nothing", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch });
    await client.virtualNetworkGatewaysUpdateTags(GW, { tags: { a: "b" } });
    await client.virtualNetworkGatewaysGet(GW);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({ tags: { a: "b" } });
    expect(calls[1]?.body).toBeNull();
    expect(calls[1]?.headers.get("Content-Type")).toBeNull();
  });

  test("an empty gatewayVip is dropped from the query string", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch });
    await client.virtualNetworkGatewaysReset({ ...GW, gatewayVip: "" });
    expect(new URL(calls[0]?.url ?? "").searchParams.has("gatewayVip")).toBe(false);
  });

  test("a per-call apiVersion overrides the client default", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch, apiVersion: "2019-06-01" });
    await client.localNetworkGatewaysList({ ...RG, apiVersion: "2020-01-01" });
    await client.localNetworkGatewaysList(RG);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2020-01-01");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("api-version")).toBe("2019-06-01");
  });

  test("shared key operations target the nested sharedkey paths", async () => {
    const { fetch, calls } = recordingFetch({ value: "k" });
    const client = new OrchidClient({ fetch });
    await client.virtualNetworkGatewayConnectionsSetSharedKey(CONN, { value: "k" });
    await client.virtualNetworkGatewayConnectionsResetSharedKey(CONN, { keyLength: 12 });
    expect(new URL(calls[0]?.url ?? "").pathname).toEndWith("/connections/conn1/sharedkey");
    expect(new URL(calls[1]?.url ?? "").pathname).toEndWith("/connections/conn1/sharedkey/reset");
    expect(calls[1]?.method).toBe("POST");
  });
});
