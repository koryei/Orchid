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

const VMSS_BASE =
  "/subscriptions/subid/resourceGroups/vmss-tester" +
  "/providers/Microsoft.Compute/virtualMachineScaleSets/vmss1";
const VM_IPCONFIG_BASE = `${VMSS_BASE}/virtualMachines/1/networkInterfaces/nic1/ipconfigurations/ip1`;

const SCALE_SET_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}";
const VM_IPCONFIG_TEMPLATE =
  `${SCALE_SET_TEMPLATE}/virtualMachines/{virtualmachineIndex}` +
  "/networkInterfaces/{networkInterfaceName}/ipconfigurations/{ipConfigurationName}";

const PUBLIC_IP: PublicIPAddress = {
  id: `${VM_IPCONFIG_BASE}/publicIPAddresses/pub1`,
  name: "pub1",
  properties: {
    dnsSettings: {
      domainNameLabel: "vm1.testvmssacc",
      fqdn: "vm1.testvmssacc.southeastasia.cloudapp.azure.com",
    },
    idleTimeoutInMinutes: 10,
    ipAddress: "13.67.119.72",
    ipConfiguration: { id: VM_IPCONFIG_BASE },
    provisioningState: "Succeeded",
    publicIPAddressVersion: "IPv4",
    publicIPAllocationMethod: "Dynamic",
  },
};

const LIST_RESULT: PublicIPAddressListResult = { value: [PUBLIC_IP] };

const SCALE_SET_PARAMS = {
  subscriptionId: "subid",
  resourceGroupName: "vmss-tester",
  virtualMachineScaleSetName: "vmss1",
};

const VM_IPCONFIG_PARAMS = {
  ...SCALE_SET_PARAMS,
  virtualmachineIndex: "1",
  networkInterfaceName: "nic1",
  ipConfigurationName: "ip1",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)).toEqual([
      `GET ${SCALE_SET_TEMPLATE}/publicipaddresses`,
      `GET ${VM_IPCONFIG_TEMPLATE}/publicipaddresses`,
      `GET ${VM_IPCONFIG_TEMPLATE}/publicipaddresses/{publicIpAddressName}`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listVirtualMachineScaleSetPublicIPAddresses hits the scale set path", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.listVirtualMachineScaleSetPublicIPAddresses(SCALE_SET_PARAMS);
    expect(result).toEqual(LIST_RESULT);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${VMSS_BASE}/publicipaddresses`);
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listVirtualMachineScaleSetVMPublicIPAddresses interpolates and encodes every path param", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = createClient({ fetch });
    const result = await client.listVirtualMachineScaleSetVMPublicIPAddresses({
      ...VM_IPCONFIG_PARAMS,
      resourceGroupName: "rg with space",
    });
    expect(result).toEqual(LIST_RESULT);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg%20with%20space/providers/Microsoft.Compute" +
        "/virtualMachineScaleSets/vmss1/virtualMachines/1/networkInterfaces/nic1" +
        "/ipconfigurations/ip1/publicipaddresses"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
  });

  test("getVirtualMachineScaleSetPublicIPAddress sends $expand and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(PUBLIC_IP));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.getVirtualMachineScaleSetPublicIPAddress({
      ...VM_IPCONFIG_PARAMS,
      publicIpAddressName: "pub1",
      expand: "ipConfiguration",
    });
    expect(result).toEqual(PUBLIC_IP);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${VM_IPCONFIG_BASE}/publicipaddresses/pub1`);
    expect(url.searchParams.get("$expand")).toBe("ipConfiguration");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(PUBLIC_IP)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.getVirtualMachineScaleSetPublicIPAddress({
        ...VM_IPCONFIG_PARAMS,
        publicIpAddressName: "pub1",
      })
    ).resolves.toEqual(PUBLIC_IP);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listVirtualMachineScaleSetPublicIPAddresses(SCALE_SET_PARAMS)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.listVirtualMachineScaleSetPublicIPAddresses(SCALE_SET_PARAMS)
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.listVirtualMachineScaleSetPublicIPAddresses(SCALE_SET_PARAMS)
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
    await expect(
      client.listVirtualMachineScaleSetPublicIPAddresses({ ...SCALE_SET_PARAMS, subscriptionId: "" })
    ).rejects.toThrow("Missing required path parameter");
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
      client.listVirtualMachineScaleSetPublicIPAddresses(SCALE_SET_PARAMS, {
        signal: controller.signal,
      })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(3);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("scale set list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find(
      (entry) => entry.operationId === "PublicIPAddresses_ListVirtualMachineScaleSetPublicIPAddresses"
    );
    if (!tool) {
      throw new Error("scale set list tool missing");
    }
    const result = await tool.handler(SCALE_SET_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LIST_RESULT));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${VMSS_BASE}/publicipaddresses`);
  });

  test("get tool validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool(
      "public_ip_addresses_get_virtual_machine_scale_set_public_ip_address",
      { subscriptionId: "s" }
    );
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool(
      "public_ip_addresses_get_virtual_machine_scale_set_public_ip_address",
      { ...VM_IPCONFIG_PARAMS, publicIpAddressName: "pub1" }
    );
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("vm ip configuration list handler returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(LIST_RESULT)).fetch })
    );
    const ok = await server.callTool(
      "public_ip_addresses_list_virtual_machine_scale_set_vm_public_ip_addresses",
      VM_IPCONFIG_PARAMS
    );
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(LIST_RESULT));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
