import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type PublicIPAddress,
  type PublicIPAddressListResult,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUB_ID = "subid";
const RESOURCE_GROUP = "vmss-tester";
const SCALE_SET = "vmss1";
const VM_INDEX = "1";
const NIC = "nic1";
const IP_CONFIG = "ip1";
const PUBLIC_IP = "pub1";

const SCALE_SET_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}";
const VM_IP_CONFIG_TEMPLATE = `${SCALE_SET_TEMPLATE}/virtualMachines/{virtualmachineIndex}/networkInterfaces/{networkInterfaceName}/ipconfigurations/{ipConfigurationName}`;

const SCALE_SET_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Compute/virtualMachineScaleSets/${SCALE_SET}`;
const VM_IP_CONFIG_PATH = `${SCALE_SET_PATH}/virtualMachines/${VM_INDEX}/networkInterfaces/${NIC}/ipconfigurations/${IP_CONFIG}`;

const PUBLIC_IP_RESOURCE: PublicIPAddress = {
  id: `${VM_IP_CONFIG_PATH}/publicIPAddresses/${PUBLIC_IP}`,
  name: PUBLIC_IP,
  properties: {
    dnsSettings: { domainNameLabel: "vm1.testvmssacc", fqdn: "vm1.testvmssacc.southeastasia.cloudapp.azure.com" },
    idleTimeoutInMinutes: 10,
    ipAddress: "13.67.119.72",
    ipConfiguration: { id: VM_IP_CONFIG_PATH },
    provisioningState: "Succeeded",
    publicIPAddressVersion: "IPv4",
    publicIPAllocationMethod: "Dynamic",
  },
};

const PUBLIC_IP_LIST: PublicIPAddressListResult = { value: [PUBLIC_IP_RESOURCE] };

const SCALE_SET_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  virtualMachineScaleSetName: SCALE_SET,
};

const VM_IP_PARAMS = {
  ...SCALE_SET_PARAMS,
  virtualmachineIndex: VM_INDEX,
  networkInterfaceName: NIC,
  ipConfigurationName: IP_CONFIG,
};

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url, method: init?.method ?? "GET", headers: new Headers(init?.headers) });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `GET ${SCALE_SET_TEMPLATE}/publicipaddresses`,
      `GET ${VM_IP_CONFIG_TEMPLATE}/publicipaddresses`,
      `GET ${VM_IP_CONFIG_TEMPLATE}/publicipaddresses/{publicIpAddressName}`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(3);
  });
});

describe("OrchidClient", () => {
  test("listVirtualMachineScaleSetPublicIPAddresses hits the scale set path with auth", async () => {
    const { fetch, calls } = mockFetch(() => json(PUBLIC_IP_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listVirtualMachineScaleSetPublicIPAddresses({
      resourceGroupName: RESOURCE_GROUP,
      virtualMachineScaleSetName: SCALE_SET,
    });
    expect(result).toEqual(PUBLIC_IP_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(`${SCALE_SET_PATH}/publicipaddresses`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2017-03-30");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("listVirtualMachineScaleSetVMPublicIPAddresses interpolates every path segment", async () => {
    const { fetch, calls } = mockFetch(() => json(PUBLIC_IP_LIST));
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.listVirtualMachineScaleSetVMPublicIPAddresses({
      resourceGroupName: RESOURCE_GROUP,
      virtualMachineScaleSetName: SCALE_SET,
      virtualmachineIndex: VM_INDEX,
      networkInterfaceName: NIC,
      ipConfigurationName: IP_CONFIG,
    });
    expect(result.value?.[0]?.name).toBe(PUBLIC_IP);
    expect(calls[0]?.url.pathname).toBe(`${VM_IP_CONFIG_PATH}/publicipaddresses`);
  });

  test("getVirtualMachineScaleSetPublicIPAddress forwards $expand and returns typed properties", async () => {
    const { fetch, calls } = mockFetch(() => json(PUBLIC_IP_RESOURCE));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.getVirtualMachineScaleSetPublicIPAddress(
      {
        resourceGroupName: RESOURCE_GROUP,
        virtualMachineScaleSetName: SCALE_SET,
        virtualmachineIndex: VM_INDEX,
        networkInterfaceName: NIC,
        ipConfigurationName: IP_CONFIG,
        publicIpAddressName: PUBLIC_IP,
      },
      { expand: "ipConfigurations" }
    );
    expect(result.properties?.ipAddress).toBe("13.67.119.72");
    expect(calls[0]?.url.pathname).toBe(`${VM_IP_CONFIG_PATH}/publicipaddresses/${PUBLIC_IP}`);
    expect(calls[0]?.url.searchParams.get("$expand")).toBe("ipConfigurations");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(PUBLIC_IP_RESOURCE)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.getVirtualMachineScaleSetPublicIPAddress({
        resourceGroupName: RESOURCE_GROUP,
        virtualMachineScaleSetName: SCALE_SET,
        virtualmachineIndex: VM_INDEX,
        networkInterfaceName: NIC,
        ipConfigurationName: IP_CONFIG,
        publicIpAddressName: PUBLIC_IP,
      })
    ).resolves.toEqual(PUBLIC_IP_RESOURCE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listVirtualMachineScaleSetPublicIPAddresses({
        resourceGroupName: RESOURCE_GROUP,
        virtualMachineScaleSetName: SCALE_SET,
      })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors and rejects malformed JSON", async () => {
    const notFound = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch: notFound.fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(
      client.listVirtualMachineScaleSetPublicIPAddresses({
        resourceGroupName: RESOURCE_GROUP,
        virtualMachineScaleSetName: SCALE_SET,
      })
    ).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    const brokenClient = new OrchidClient({ fetch: broken.fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(
      brokenClient.listVirtualMachineScaleSetPublicIPAddresses({
        resourceGroupName: RESOURCE_GROUP,
        virtualMachineScaleSetName: SCALE_SET,
      })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const fileClient = new OrchidClient({ baseUrl: "file:///etc/passwd" });
    expect(() => fileClient.buildUrl("/publicipaddresses")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("list tool handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(PUBLIC_IP_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find(
      (entry) => entry.name === "public_ip_addresses_list_virtual_machine_scale_set_public_ip_addresses"
    );
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler(SCALE_SET_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PUBLIC_IP_LIST));
  });

  test("get tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("public_ip_addresses_get_virtual_machine_scale_set_public_ip_address", {
      ...VM_IP_PARAMS,
      publicIpAddressName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("public_ip_addresses_get_virtual_machine_scale_set_public_ip_address", {
      ...VM_IP_PARAMS,
      publicIpAddressName: PUBLIC_IP,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("vm list tool dispatches to the VM IP configuration endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json(PUBLIC_IP_LIST));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const result = await server.callTool(
      "public_ip_addresses_list_virtual_machine_scale_set_vm_public_ip_addresses",
      VM_IP_PARAMS
    );
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(`${VM_IP_CONFIG_PATH}/publicipaddresses`);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
