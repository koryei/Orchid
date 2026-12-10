import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type NetworkInterface,
  type NetworkInterfaceIPConfiguration,
  type NetworkInterfaceIPConfigurationListResult,
  type NetworkInterfaceListResult,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const SCALE_SET_BASE =
  "/subscriptions/subid/resourceGroups/rg1/providers/microsoft.Compute/virtualMachineScaleSets/vmss1";
const VM_BASE = `${SCALE_SET_BASE}/virtualMachines/2/networkInterfaces/nic1`;

const NIC_LIST: NetworkInterfaceListResult = {
  value: [
    {
      id: `${SCALE_SET_BASE}/virtualMachines/0/networkInterfaces/nic1`,
      name: "nic1",
      properties: {
        macAddress: "00-00-00-00-00-00",
        primary: true,
        provisioningState: "Succeeded",
      },
    },
  ],
};

const NIC: NetworkInterface = {
  id: VM_BASE,
  name: "nic1",
  etag: "etag-value",
  properties: { primary: true, provisioningState: "Succeeded" },
};

const IP_CONFIG: NetworkInterfaceIPConfiguration = {
  id: `${VM_BASE}/ipConfigurations/ip1`,
  name: "ip1",
  properties: {
    primary: true,
    privateIPAddress: "10.0.0.6",
    privateIPAllocationMethod: "Dynamic",
    provisioningState: "Succeeded",
  },
};

const IP_CONFIG_LIST: NetworkInterfaceIPConfigurationListResult = { value: [IP_CONFIG] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}/networkInterfaces",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}/virtualMachines/{virtualmachineIndex}/networkInterfaces",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}/virtualMachines/{virtualmachineIndex}/networkInterfaces/{networkInterfaceName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}/virtualMachines/{virtualmachineIndex}/networkInterfaces/{networkInterfaceName}/ipConfigurations",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}/virtualMachines/{virtualmachineIndex}/networkInterfaces/{networkInterfaceName}/ipConfigurations/{ipConfigurationName}",
    ]);
    expect(
      SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.startsWith("NetworkInterfaces_"))
    ).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listVirtualMachineScaleSetNetworkInterfaces hits the scale set path", async () => {
    const { fetch, calls } = mockFetch(() => json(NIC_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.listVirtualMachineScaleSetNetworkInterfaces({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      virtualMachineScaleSetName: "vmss1",
    });
    expect(result).toEqual(NIC_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${SCALE_SET_BASE}/networkInterfaces`);
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listVirtualMachineScaleSetVMNetworkInterfaces encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(NIC_LIST));
    const client = createClient({ fetch });
    const result = await client.listVirtualMachineScaleSetVMNetworkInterfaces({
      subscriptionId: "sub id",
      resourceGroupName: "rg 1",
      virtualMachineScaleSetName: "vmss1",
      virtualmachineIndex: "1",
    });
    expect(result).toEqual(NIC_LIST);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%201/providers/microsoft.Compute/virtualMachineScaleSets/vmss1/virtualMachines/1/networkInterfaces"
    );
  });

  test("getVirtualMachineScaleSetNetworkInterface sends $expand and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(NIC));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.getVirtualMachineScaleSetNetworkInterface({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      virtualMachineScaleSetName: "vmss1",
      virtualmachineIndex: "2",
      networkInterfaceName: "nic1",
      expand: "ipConfigurations",
    });
    expect(result).toEqual(NIC);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(VM_BASE);
    expect(url.searchParams.get("$expand")).toBe("ipConfigurations");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("listVirtualMachineScaleSetIpConfigurations returns the ip configuration list", async () => {
    const { fetch, calls } = mockFetch(() => json(IP_CONFIG_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.listVirtualMachineScaleSetIpConfigurations({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      virtualMachineScaleSetName: "vmss1",
      virtualmachineIndex: "2",
      networkInterfaceName: "nic1",
    });
    expect(result.value?.[0]?.name).toBe("ip1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${VM_BASE}/ipConfigurations`);
  });

  test("getVirtualMachineScaleSetIpConfiguration addresses the named configuration", async () => {
    const { fetch, calls } = mockFetch(() => json(IP_CONFIG));
    const client = new OrchidClient({ fetch });
    const result = await client.getVirtualMachineScaleSetIpConfiguration({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      virtualMachineScaleSetName: "vmss1",
      virtualmachineIndex: "2",
      networkInterfaceName: "nic1",
      ipConfigurationName: "ip1",
    });
    expect(result.properties?.privateIPAddress).toBe("10.0.0.6");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${VM_BASE}/ipConfigurations/ip1`);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(NIC)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.getVirtualMachineScaleSetNetworkInterface({
        subscriptionId: "s",
        resourceGroupName: "rg",
        virtualMachineScaleSetName: "vmss",
        virtualmachineIndex: "1",
        networkInterfaceName: "nic",
      })
    ).resolves.toEqual(NIC);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listVirtualMachineScaleSetNetworkInterfaces({
        subscriptionId: "s",
        resourceGroupName: "rg",
        virtualMachineScaleSetName: "vmss",
      })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.listVirtualMachineScaleSetVMNetworkInterfaces({
        subscriptionId: "s",
        resourceGroupName: "rg",
        virtualMachineScaleSetName: "vmss",
        virtualmachineIndex: "1",
      })
    ).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.listVirtualMachineScaleSetNetworkInterfaces({
        subscriptionId: "s",
        resourceGroupName: "rg",
        virtualMachineScaleSetName: "vmss",
      })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient({ fetch: mockFetch(() => json(NIC)).fetch });
    await expect(
      httpsClient.getVirtualMachineScaleSetNetworkInterface({
        subscriptionId: "",
        resourceGroupName: "rg",
        virtualMachineScaleSetName: "vmss",
        virtualmachineIndex: "1",
        networkInterfaceName: "nic",
      })
    ).rejects.toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json(NIC)).fetch,
      headers: { "X-Bad": "a\r\nb" },
    });
    await expect(
      client.listVirtualMachineScaleSetNetworkInterfaces({
        subscriptionId: "s",
        resourceGroupName: "rg",
        virtualMachineScaleSetName: "vmss",
      })
    ).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listVirtualMachineScaleSetNetworkInterfaces(
        { subscriptionId: "s", resourceGroupName: "rg", virtualMachineScaleSetName: "vmss" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("blocks cross-origin URLs (SSRF)", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() => client.buildUrl("//evil.test/steal")).toThrow("URL origin mismatch (SSRF blocked)");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(5);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}/virtualMachines/{virtualmachineIndex}/networkInterfaces/{networkInterfaceName}/ipConfigurations/{ipConfigurationName}"
    );
  });

  test("list_virtual_machine_scale_set_network_interfaces handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(NIC_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find(
      (entry) => entry.name === "list_virtual_machine_scale_set_network_interfaces"
    );
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      virtualMachineScaleSetName: "vmss1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(NIC_LIST));
  });

  test("get_virtual_machine_scale_set_ip_configuration validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_virtual_machine_scale_set_ip_configuration", {
      subscriptionId: "s",
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("get_virtual_machine_scale_set_ip_configuration", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      virtualMachineScaleSetName: "vmss",
      virtualmachineIndex: "1",
      networkInterfaceName: "nic",
      ipConfigurationName: "ip1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("list_virtual_machine_scale_set_ip_configurations serializes data and unknown tools error", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(IP_CONFIG_LIST)).fetch })
    );
    const ok = await server.callTool("list_virtual_machine_scale_set_ip_configurations", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      virtualMachineScaleSetName: "vmss1",
      virtualmachineIndex: "2",
      networkInterfaceName: "nic1",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(IP_CONFIG_LIST));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });

  test("get_virtual_machine_scale_set_network_interface serializes the result", async () => {
    const { fetch, calls } = mockFetch(() => json(NIC));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find(
      (entry) => entry.name === "get_virtual_machine_scale_set_network_interface"
    );
    if (!tool) {
      throw new Error("get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      virtualMachineScaleSetName: "vmss1",
      virtualmachineIndex: "2",
      networkInterfaceName: "nic1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(NIC));
    expect(calls[0]?.method).toBe("GET");
  });
});
