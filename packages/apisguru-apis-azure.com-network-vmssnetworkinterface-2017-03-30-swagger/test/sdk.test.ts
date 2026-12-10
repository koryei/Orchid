import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkInterfacesClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import { MCP_TOOLS, GetVmssIpConfigurationInput, createTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const SCALE_SET_PREFIX =
  "/subscriptions/sub-1/resourceGroups/rg1/providers/microsoft.Compute/virtualMachineScaleSets/vmss1";

const NIC = {
  id: `${SCALE_SET_PREFIX}/virtualMachines/0/networkInterfaces/nic1`,
  name: "nic1",
  properties: {
    macAddress: "00-00-00-00-00-00",
    primary: true,
    provisioningState: "Succeeded",
    ipConfigurations: [
      {
        id: `${SCALE_SET_PREFIX}/virtualMachines/0/networkInterfaces/nic1/ipConfigurations/ip1`,
        name: "ip1",
        properties: { primary: true, privateIPAddress: "10.0.0.4", privateIPAddressVersion: "IPv4" },
      },
    ],
  },
};

const IP_CONFIG = {
  id: `${SCALE_SET_PREFIX}/virtualMachines/2/networkInterfaces/nic1/ipConfigurations/ip1`,
  name: "ip1",
  properties: {
    primary: true,
    privateIPAddress: "10.0.0.6",
    privateIPAddressVersion: "IPv4",
    provisioningState: "Succeeded",
  },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({ url: String(input), method: init?.method ?? "GET" });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const scope = { subscriptionId: "sub-1", resourceGroupName: "rg1", virtualMachineScaleSetName: "vmss1" };
const vmScope = { ...scope, virtualmachineIndex: "0" };
const nicScope = { ...vmScope, networkInterfaceName: "nic1" };

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 5 vmss network interface operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(5);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has(`GET ${SCALE_SET_PREFIX.replace("sub-1", "{subscriptionId}").replace("rg1", "{resourceGroupName}").replace("vmss1", "{virtualMachineScaleSetName}")}/networkInterfaces`)).toBe(true);
    expect(keys.size).toBe(5);
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.method).toBe("GET");
      expect(entry.operationId.startsWith("NetworkInterfaces_")).toBe(true);
    }
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("network_interfaces_get_virtual_machine_scale_set_ip_configuration")?.operationId).toBe(
      "NetworkInterfaces_GetVirtualMachineScaleSetIpConfiguration"
    );
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}", {
        subscriptionId: "sub-1",
        resourceGroupName: "rg1",
      })
    ).toBe("/subscriptions/sub-1/resourceGroups/rg1");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal, CRLF, empty and keeps slashes between segments", () => {
    expect(sanitizePathParam("/subscriptions/abc/resourceGroups/rg")).toBe("/subscriptions/abc/resourceGroups/rg");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\\b")).toThrow("Unsafe path parameter");
  });
});

describe("NetworkInterfacesClient", () => {
  test("listVirtualMachineScaleSetNetworkInterfaces calls the scale set endpoint", async () => {
    const mock = makeFetch([jsonResponse({ value: [NIC] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listVirtualMachineScaleSetNetworkInterfaces(scope);

    expect(result?.value?.[0]?.name).toBe("nic1");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(mock.calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${SCALE_SET_PREFIX}/networkInterfaces`);
    expect(url.searchParams.get("api-version")).toBe("2017-03-30");
  });

  test("listVirtualMachineScaleSetVMNetworkInterfaces includes the vm index", async () => {
    const mock = makeFetch([jsonResponse({ value: [NIC] })]);
    const client = new NetworkInterfacesClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.listVirtualMachineScaleSetVMNetworkInterfaces(vmScope);

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`${SCALE_SET_PREFIX}/virtualMachines/0/networkInterfaces`);
  });

  test("getVirtualMachineScaleSetNetworkInterface forwards $expand", async () => {
    const mock = makeFetch([jsonResponse(NIC)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getVirtualMachineScaleSetNetworkInterface({ ...nicScope, expand: "ipConfigurations" });

    expect(result?.properties?.primary).toBe(true);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SCALE_SET_PREFIX}/virtualMachines/0/networkInterfaces/nic1`);
    expect(url.searchParams.get("$expand")).toBe("ipConfigurations");
  });

  test("listVirtualMachineScaleSetIpConfigurations returns ip configurations", async () => {
    const mock = makeFetch([jsonResponse({ value: [IP_CONFIG] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listVirtualMachineScaleSetIpConfigurations(nicScope);

    expect(result?.value?.[0]?.properties?.privateIPAddress).toBe("10.0.0.6");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      `${SCALE_SET_PREFIX}/virtualMachines/0/networkInterfaces/nic1/ipConfigurations`
    );
  });

  test("getVirtualMachineScaleSetIpConfiguration builds the full path", async () => {
    const mock = makeFetch([jsonResponse(IP_CONFIG)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getVirtualMachineScaleSetIpConfiguration({
      ...nicScope,
      ipConfigurationName: "ip1",
    });

    expect(result?.name).toBe("ip1");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      `${SCALE_SET_PREFIX}/virtualMachines/0/networkInterfaces/nic1/ipConfigurations/ip1`
    );
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ value: [NIC] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listVirtualMachineScaleSetNetworkInterfaces(scope);

    expect(result?.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 until exhausted and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listVirtualMachineScaleSetNetworkInterfaces(scope)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listVirtualMachineScaleSetNetworkInterfaces(scope)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listVirtualMachineScaleSetNetworkInterfaces(scope)).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.listVirtualMachineScaleSetNetworkInterfaces({ ...scope, subscriptionId: "" })
    ).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listVirtualMachineScaleSetNetworkInterfaces(scope)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listVirtualMachineScaleSetNetworkInterfaces(scope)).rejects.toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects a path traversal attempt in a path parameter", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.listVirtualMachineScaleSetNetworkInterfaces({ ...scope, resourceGroupName: "../../secret" })
    ).rejects.toThrow("Unsafe path parameter");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("list tool validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ value: [NIC] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find(
      (tool) => tool.name === "network_interfaces_list_virtual_machine_scale_set_network_interfaces"
    );
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse(scope);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
  });

  test("get network interface tool rejects unknown input keys", async () => {
    const mock = makeFetch([jsonResponse(NIC)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find(
      (tool) => tool.name === "network_interfaces_get_virtual_machine_scale_set_network_interface"
    );
    expect(entry).toBeDefined();
    if (!entry) return;

    expect(entry.inputSchema.safeParse({ ...nicScope, unexpected: true }).success).toBe(false);
    const result = await entry.handler({ ...nicScope, expand: "ipConfigurations" });
    expect(result).toEqual(NIC);
  });

  test("list ip configurations tool returns the SDK payload", async () => {
    const mock = makeFetch([jsonResponse({ value: [IP_CONFIG] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find(
      (tool) => tool.name === "network_interfaces_list_virtual_machine_scale_set_ip_configurations"
    );
    if (!entry) throw new Error("tool missing");

    const result = await entry.handler(nicScope);
    expect(result).toEqual({ value: [IP_CONFIG] });
  });

  test("get ip configuration tool builds the full path", async () => {
    const mock = makeFetch([jsonResponse(IP_CONFIG)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find(
      (tool) => tool.name === "network_interfaces_get_virtual_machine_scale_set_ip_configuration"
    );
    if (!entry) throw new Error("tool missing");

    const result = await entry.handler({ ...nicScope, ipConfigurationName: "ip1" });
    expect(result).toEqual(IP_CONFIG);
    expect(new URL(mock.calls[0]?.url ?? "").pathname.endsWith("/ipConfigurations/ip1")).toBe(true);
  });

  test("vm network interfaces tool passes the vm index through", async () => {
    const mock = makeFetch([jsonResponse({ value: [NIC] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find(
      (tool) => tool.name === "network_interfaces_list_virtual_machine_scale_set_vm_network_interfaces"
    );
    if (!entry) throw new Error("tool missing");

    await entry.handler(vmScope);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      `${SCALE_SET_PREFIX}/virtualMachines/0/networkInterfaces`
    );
  });
});

describe("Zod schemas", () => {
  test("GetVmssIpConfigurationInput requires ipConfigurationName", () => {
    expect(GetVmssIpConfigurationInput.safeParse(nicScope).success).toBe(false);
    expect(
      GetVmssIpConfigurationInput.safeParse({ ...nicScope, ipConfigurationName: "ip1" }).success
    ).toBe(true);
  });

  test("GetVmssIpConfigurationInput rejects an empty subscription id", () => {
    expect(
      GetVmssIpConfigurationInput.safeParse({ ...nicScope, subscriptionId: "", ipConfigurationName: "ip1" }).success
    ).toBe(false);
  });
});
