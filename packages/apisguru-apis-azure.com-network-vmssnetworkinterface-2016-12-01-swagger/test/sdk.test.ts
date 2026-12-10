import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkInterfacesClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type NetworkInterface,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg1";
const VMSS = "vmss1";
const VM_INDEX = "0";
const NIC_NAME = "nic1";

const SAMPLE_NIC: NetworkInterface = {
  id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Compute/virtualMachineScaleSets/${VMSS}/virtualMachines/${VM_INDEX}/networkInterfaces/${NIC_NAME}`,
  location: "eastus",
  name: NIC_NAME,
  etag: "W/\"etag\"",
  properties: {
    primary: true,
    macAddress: "00-0D-3A-00-00-00",
    provisioningState: "Succeeded",
    ipConfigurations: [
      { name: "ipconfig1", properties: { primary: true, privateIPAddress: "10.0.0.4" } },
    ],
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}/networkInterfaces",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}/virtualMachines/{virtualmachineIndex}/networkInterfaces",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}/virtualMachines/{virtualmachineIndex}/networkInterfaces/{networkInterfaceName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("NetworkInterfacesClient", () => {
  test("listVirtualMachineScaleSetNetworkInterfaces targets the management host with api-version", async () => {
    const payload = { value: [SAMPLE_NIC] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new NetworkInterfacesClient({
      fetch,
      token: "secret-token",
      subscriptionId: SUBSCRIPTION,
    });
    const result = await client.listVirtualMachineScaleSetNetworkInterfaces(RESOURCE_GROUP, VMSS);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/microsoft.Compute/virtualMachineScaleSets/${VMSS}/networkInterfaces`
    );
    expect(url.searchParams.get("api-version")).toBe("2016-09-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listVirtualMachineScaleSetVMNetworkInterfaces encodes the virtual machine index", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: SUBSCRIPTION });
    await client.listVirtualMachineScaleSetVMNetworkInterfaces(RESOURCE_GROUP, VMSS, VM_INDEX);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/microsoft.Compute/virtualMachineScaleSets/${VMSS}/virtualMachines/${VM_INDEX}/networkInterfaces`
    );
    expect(url.searchParams.get("api-version")).toBe("2016-09-01");
  });

  test("getVirtualMachineScaleSetNetworkInterface forwards $expand and decodes the resource", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_NIC));
    const client = new NetworkInterfacesClient({ fetch, subscriptionId: SUBSCRIPTION });
    const result = await client.getVirtualMachineScaleSetNetworkInterface(
      RESOURCE_GROUP,
      VMSS,
      VM_INDEX,
      NIC_NAME,
      { expand: "ipConfigurations" }
    );
    expect(result).toEqual(SAMPLE_NIC);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/microsoft.Compute/virtualMachineScaleSets/${VMSS}/virtualMachines/${VM_INDEX}/networkInterfaces/${NIC_NAME}`
    );
    expect(url.searchParams.get("$expand")).toBe("ipConfigurations");
  });

  test("listAllVirtualMachineScaleSetNetworkInterfaces follows nextLink", async () => {
    const second: NetworkInterface = { ...SAMPLE_NIC, name: "nic2" };
    const nextLink = `https://management.azure.com/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/microsoft.Compute/virtualMachineScaleSets/${VMSS}/networkInterfaces?page=2&api-version=2016-09-01`;
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [SAMPLE_NIC], nextLink }) : json({ value: [second] })
    );
    const client = new NetworkInterfacesClient({ fetch, subscriptionId: SUBSCRIPTION });
    const all = await client.listAllVirtualMachineScaleSetNetworkInterfaces(RESOURCE_GROUP, VMSS);
    expect(all.map((entry) => entry.name)).toEqual([NIC_NAME, "nic2"]);
    expect(calls).toHaveLength(2);
    const second_ = new URL(calls[1]?.url ?? "");
    expect(second_.searchParams.get("page")).toBe("2");
    expect(second_.searchParams.get("api-version")).toBe("2016-09-01");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ value: [SAMPLE_NIC] })
    );
    const client = new NetworkInterfacesClient({
      fetch: flaky.fetch,
      subscriptionId: SUBSCRIPTION,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await expect(
      client.listVirtualMachineScaleSetNetworkInterfaces(RESOURCE_GROUP, VMSS)
    ).resolves.toEqual({ value: [SAMPLE_NIC] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new NetworkInterfacesClient({
      fetch: down.fetch,
      subscriptionId: SUBSCRIPTION,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await failing
      .listVirtualMachineScaleSetNetworkInterfaces(RESOURCE_GROUP, VMSS)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON, missing subscription and cross-origin base URLs", async () => {
    const client = new NetworkInterfacesClient({
      fetch: mockFetch(() => json({})).fetch,
      subscriptionId: SUBSCRIPTION,
    });
    await expect(client.listVirtualMachineScaleSetNetworkInterfaces("..", VMSS)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const anonymous = new NetworkInterfacesClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      anonymous.listVirtualMachineScaleSetNetworkInterfaces(RESOURCE_GROUP, VMSS)
    ).rejects.toThrow("Missing path parameter: subscriptionId");

    const malformed = new NetworkInterfacesClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      subscriptionId: SUBSCRIPTION,
      maxRetries: 0,
    });
    await expect(
      malformed.listVirtualMachineScaleSetNetworkInterfaces(RESOURCE_GROUP, VMSS)
    ).rejects.toThrow("Malformed JSON response");

    expect(() =>
      new NetworkInterfacesClient({ baseUrl: "ftp://example.test" }).buildUrl("/subscriptions")
    ).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: NIC_NAME }] }));
    const tools = createMcpTools(
      new NetworkInterfacesClient({ fetch, subscriptionId: SUBSCRIPTION })
    );
    const tool = tools.find(
      (entry) => entry.name === "network_interfaces_list_virtual_machine_scale_set_network_interfaces"
    );
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({
      resourceGroupName: RESOURCE_GROUP,
      virtualMachineScaleSetName: VMSS,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"nic1"}]}');
  });

  test("get tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(
      new NetworkInterfacesClient({ fetch, subscriptionId: SUBSCRIPTION })
    );
    const toolName = "network_interfaces_get_virtual_machine_scale_set_network_interface";
    const invalid = await server.callTool(toolName, {
      resourceGroupName: "",
      virtualMachineScaleSetName: VMSS,
      virtualmachineIndex: VM_INDEX,
      networkInterfaceName: NIC_NAME,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool(toolName, {
      resourceGroupName: RESOURCE_GROUP,
      virtualMachineScaleSetName: VMSS,
      virtualmachineIndex: VM_INDEX,
      networkInterfaceName: NIC_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("vm list tool forwards the subscription override and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new NetworkInterfacesClient({ fetch }));
    const result = await server.callTool(
      "network_interfaces_list_virtual_machine_scale_set_vm_network_interfaces",
      {
        resourceGroupName: RESOURCE_GROUP,
        virtualMachineScaleSetName: VMSS,
        virtualmachineIndex: VM_INDEX,
        subscriptionId: SUBSCRIPTION,
      }
    );
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toContain(`/subscriptions/${SUBSCRIPTION}/`);
    expect(server.listTools()).toHaveLength(3);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });
});
