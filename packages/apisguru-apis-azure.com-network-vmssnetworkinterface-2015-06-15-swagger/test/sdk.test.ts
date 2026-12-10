import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type NetworkInterface,
  type NetworkInterfaceList,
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
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}";
const LIST_VMSS_PATH = `${VMSS_BASE}/networkInterfaces`;
const LIST_VM_PATH = `${VMSS_BASE}/virtualMachines/{virtualmachineIndex}/networkInterfaces`;
const GET_PATH = `${LIST_VM_PATH}/{networkInterfaceName}`;

const RESOLVED_VMSS =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/microsoft.Compute/virtualMachineScaleSets/vmss-1";

const LIST_RESULT: NetworkInterfaceList = {
  nextLink: `https://management.azure.com${RESOLVED_VMSS}/networkInterfaces?$skip=1`,
  value: [
    {
      etag: "W/\"etag-1\"",
      id: `${RESOLVED_VMSS}/networkInterfaces/nic-1`,
      location: "westus",
      name: "nic-1",
      properties: { primary: true },
      tags: { env: "test" },
      type: "Microsoft.Compute/virtualMachineScaleSets/networkInterfaces",
    },
  ],
};

const SINGLE_RESULT: NetworkInterface = {
  etag: "W/\"etag-2\"",
  id: `${RESOLVED_VMSS}/virtualMachines/0/networkInterfaces/nic-2`,
  location: "westus",
  name: "nic-2",
  properties: { primary: false },
  tags: { env: "prod" },
  type: "Microsoft.Compute/virtualMachineScaleSets/virtualMachines/networkInterfaces",
};

const VMSS_PARAMS = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  virtualMachineScaleSetName: "vmss-1",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([`GET ${LIST_VMSS_PATH}`, `GET ${LIST_VM_PATH}`, `GET ${GET_PATH}`]);
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).toEqual([
      "NetworkInterfaces_ListVirtualMachineScaleSetNetworkInterfaces",
      "NetworkInterfaces_ListVirtualMachineScaleSetVMNetworkInterfaces",
      "NetworkInterfaces_GetVirtualMachineScaleSetNetworkInterface",
    ]);
  });
});

describe("OrchidClient", () => {
  test("listVirtualMachineScaleSetNetworkInterfaces hits the scale set path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.listVirtualMachineScaleSetNetworkInterfaces(VMSS_PARAMS);
    expect(result).toEqual(LIST_RESULT);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${RESOLVED_VMSS}/networkInterfaces`);
    expect(url.searchParams.get("api-version")).toBe("2015-06-15");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listVirtualMachineScaleSetVMNetworkInterfaces encodes the VM index", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listVirtualMachineScaleSetVMNetworkInterfaces({
      ...VMSS_PARAMS,
      subscriptionId: "sub 1",
      virtualmachineIndex: "0",
      apiVersion: "2016-01-01",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%201/resourceGroups/rg-1/providers/microsoft.Compute/virtualMachineScaleSets/vmss-1/virtualMachines/0/networkInterfaces"
    );
    expect(url.searchParams.get("api-version")).toBe("2016-01-01");
  });

  test("getVirtualMachineScaleSetNetworkInterface forwards $expand and returns one interface", async () => {
    const { fetch, calls } = mockFetch(() => json(SINGLE_RESULT));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.getVirtualMachineScaleSetNetworkInterface({
      ...VMSS_PARAMS,
      virtualmachineIndex: "0",
      networkInterfaceName: "nic-2",
      expand: "ipConfigurations",
    });
    expect(result).toEqual(SINGLE_RESULT);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${RESOLVED_VMSS}/virtualMachines/0/networkInterfaces/nic-2`);
    expect(url.searchParams.get("$expand")).toBe("ipConfigurations");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(LIST_RESULT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listVirtualMachineScaleSetNetworkInterfaces(VMSS_PARAMS)).resolves.toEqual(
      LIST_RESULT
    );
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listVirtualMachineScaleSetVMNetworkInterfaces({ ...VMSS_PARAMS, virtualmachineIndex: "0" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry a 404 and reports the response body", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client.listVirtualMachineScaleSetNetworkInterfaces(VMSS_PARAMS).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ message: "not found" });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listVirtualMachineScaleSetNetworkInterfaces(VMSS_PARAMS)).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x/networkInterfaces")).toThrow("Unsupported protocol");
    expect(() =>
      client.getVirtualMachineScaleSetNetworkInterface({
        ...VMSS_PARAMS,
        virtualmachineIndex: "0",
        networkInterfaceName: "",
      })
    ).toThrow("Missing required path parameter");
  });

  test("rejects header values containing CRLF", async () => {
    const { fetch } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch, headers: { "x-trace": "a\r\nb" } });
    await expect(client.listVirtualMachineScaleSetNetworkInterfaces(VMSS_PARAMS)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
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
      client.listVirtualMachineScaleSetNetworkInterfaces(VMSS_PARAMS, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([`GET ${LIST_VMSS_PATH}`, `GET ${LIST_VM_PATH}`, `GET ${GET_PATH}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_vmss_network_interfaces handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_vmss_network_interfaces");
    if (!tool) {
      throw new Error("list_vmss_network_interfaces tool missing");
    }
    const result = await tool.handler(VMSS_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LIST_RESULT));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${RESOLVED_VMSS}/networkInterfaces`);
  });

  test("get_vmss_network_interface handler forwards $expand", async () => {
    const { fetch, calls } = mockFetch(() => json(SINGLE_RESULT));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_vmss_network_interface", {
      ...VMSS_PARAMS,
      virtualmachineIndex: "0",
      networkInterfaceName: "nic-2",
      expand: "ipConfigurations",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SINGLE_RESULT));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$expand")).toBe("ipConfigurations");
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("list_vmss_vm_network_interfaces", {});
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("list_vmss_vm_network_interfaces", {
      ...VMSS_PARAMS,
      virtualmachineIndex: "0",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("callTool serializes data, lists tools and rejects unknown names", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(LIST_RESULT)).fetch })
    );
    const ok = await server.callTool("list_vmss_network_interfaces", VMSS_PARAMS);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(LIST_RESULT));
    expect(server.listTools()).toHaveLength(3);
    expect(server.listTools().map((entry) => entry.name)).toEqual([
      "list_vmss_network_interfaces",
      "list_vmss_vm_network_interfaces",
      "get_vmss_network_interface",
    ]);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });
});
