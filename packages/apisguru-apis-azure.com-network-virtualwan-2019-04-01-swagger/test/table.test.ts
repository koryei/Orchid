import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS, VirtualWanClient, fillArgs } from "../src/client";
import { MCP_SERVER, MCP_TOOLS, SERVER_NAME, createMcpServer } from "../src/mcp";

const SUB = "11111111-2222-3333-4444-555555555555";
const RG = "rg1";

interface Recorded {
  path: string;
  method: string;
  body: string | undefined;
}

function mockFetch(status = 200, payload: unknown = { location: "West US" }): {
  fetch: (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      path: url.pathname,
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify(payload), { status, headers: { "Content-Type": "application/json" } });
  };
  return { fetch: fetchImpl, calls };
}

function shapeKeys(tool: (typeof MCP_TOOLS)[number]): string[] {
  const schema = tool.inputSchema as unknown as { shape?: Record<string, unknown> };
  return Object.keys(schema.shape ?? {});
}

function carriesBody(tool: (typeof MCP_TOOLS)[number]): boolean {
  return tool.method === "PUT" || tool.method === "PATCH" || /(generatevpnprofile|vpnConfiguration)$/.test(tool.path);
}

function validBody(path: string, method: string): unknown {
  if (method === "PATCH") {
    return { tags: { env: "test" } };
  }
  if (path.endsWith("/generatevpnprofile")) {
    return { authenticationMethod: "EAPTLS" };
  }
  if (path.endsWith("/vpnConfiguration")) {
    return { outputBlobSasUrl: "https://blob.example/config?sig=abc" };
  }
  if (path.includes("/p2sVpnServerConfigurations/")) {
    return { name: "configuration1" };
  }
  if (path.includes("/vpnConnections/")) {
    return { name: "connection1" };
  }
  if (path.includes("/virtualHubs/")) {
    return { location: "West US", properties: { addressPrefix: "10.168.0.0/24" } };
  }
  if (path.includes("/p2svpnGateways/")) {
    return { location: "West US", properties: { vpnGatewayScaleUnit: 2 } };
  }
  return { location: "West US" };
}

/** Fills every declared parameter of a tool with a benign value. */
function validInput(tool: (typeof MCP_TOOLS)[number]): Record<string, unknown> {
  const input: Record<string, unknown> = {};
  for (const key of shapeKeys(tool)) {
    input[key] = key === "body" ? validBody(tool.path, tool.method) : "resource1";
  }
  return input;
}

describe("route table", () => {
  test("exposes one endpoint per OpenAPI operation with a non-empty operation id", () => {
    expect(SDK_ENDPOINTS).toHaveLength(45);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).size).toBe(45);
  });

  test("fills positional path parameters and rejects missing values", () => {
    expect(fillArgs("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}", [SUB, RG])).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}`
    );
    expect(() => fillArgs("/subscriptions/{subscriptionId}", [])).toThrow("Missing path parameter: subscriptionId");
    expect(() => fillArgs("/subscriptions/{subscriptionId}", [""])).toThrow("Missing path parameter: subscriptionId");
  });
});

describe("table-generated MCP schemas", () => {
  test("every tool has a unique snake_case name and a strict schema over its path parameters", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const tool of MCP_TOOLS) {
      expect(tool.name).toMatch(/^[a-z0-9_]+$/);
      const params = (tool.path.match(/\{([^}]+)\}/g) ?? []).map((token) => token.slice(1, -1));
      const expected = carriesBody(tool) ? [...params, "body"] : params;
      expect(`${tool.name}: ${shapeKeys(tool).join(",")}`).toBe(`${tool.name}: ${expected.join(",")}`);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("every tool accepts a minimal valid input and rejects a traversal-shaped identifier", () => {
    for (const tool of MCP_TOOLS) {
      const input = validInput(tool);
      const parsed = tool.inputSchema.safeParse(input);
      if (!parsed.success) {
        throw new Error(`${tool.name} rejected a valid input: ${parsed.error.issues.map((issue) => issue.message).join("; ")}`);
      }
      for (const key of shapeKeys(tool)) {
        if (key === "body") {
          continue;
        }
        expect(tool.inputSchema.safeParse({ ...input, [key]: ".." }).success).toBe(false);
        expect(tool.inputSchema.safeParse({ ...input, [key]: "a".repeat(5000) }).success).toBe(false);
      }
    }
  });

  test("body schemas stay strict about unknown nested properties", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "virtual_hubs_create_or_update");
    if (!tool) {
      throw new Error("virtual_hubs_create_or_update tool missing");
    }
    const base = { subscriptionId: SUB, resourceGroupName: RG, virtualHubName: "hub1" };
    expect(tool.inputSchema.safeParse({ ...base, body: { location: "West US", bogus: 1 } }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...base, body: { location: "West US", properties: { bogus: 1 } } }).success).toBe(
      false
    );
    expect(tool.inputSchema.safeParse({ ...base, body: { location: "West US" } }).success).toBe(true);
  });
});

describe("table-generated MCP handlers", () => {
  test("a body-carrying tool forwards the parsed body to the SDK path", async () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "p2s_vpn_server_configurations_create_or_update");
    if (!tool) {
      throw new Error("p2s_vpn_server_configurations_create_or_update tool missing");
    }
    const { fetch, calls } = mockFetch();
    const server = createMcpServer(new VirtualWanClient({ fetch }));
    const input = { ...validInput(tool), body: { name: "configuration1" } };
    const result = await server.callTool(tool.name, input);
    expect(result.isError === undefined ? "ok" : result.content[0]?.text).toBe("ok");
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "configuration1" });
    expect(calls[0]?.path).toBe(
      `/subscriptions/resource1/resourceGroups/resource1/providers/Microsoft.Network/virtualWans/resource1/p2sVpnServerConfigurations/resource1`
    );
  });

  test("a delete tool reports an empty body as null text", async () => {
    const { fetch, calls } = mockFetch(204, null);
    const server = createMcpServer(new VirtualWanClient({ fetch }));
    const result = await server.callTool("vpn_sites_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      vpnSiteName: "site1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("the vpnConfiguration download tool requires an https sas URL", async () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "vpn_sites_configuration_download");
    if (!tool) {
      throw new Error("vpn_sites_configuration_download tool missing");
    }
    const { fetch, calls } = mockFetch();
    const server = createMcpServer(new VirtualWanClient({ fetch }));
    const base = validInput(tool);
    const rejected = await server.callTool(tool.name, { ...base, body: { outputBlobSasUrl: "http://blob.example/c" } });
    expect(rejected.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const accepted = await server.callTool(tool.name, {
      ...base,
      body: { outputBlobSasUrl: "https://blob.example/config?sig=abc", vpnSites: ["/subscriptions/x/vpnSites/s1"] },
    });
    expect(accepted.isError === undefined ? "ok" : accepted.content[0]?.text).toBe("ok");
    expect(calls[0]?.method).toBe("POST");
  });

  test("the default server exposes the package identity and the full catalogue", () => {
    expect(MCP_SERVER.name).toBe(SERVER_NAME);
    expect(MCP_SERVER.version).toBe("0.0.1");
    expect(MCP_SERVER.listTools()).toHaveLength(45);
    expect(MCP_SERVER.tools.map((tool) => tool.name)).toEqual(MCP_TOOLS.map((tool) => tool.name));
  });
});
