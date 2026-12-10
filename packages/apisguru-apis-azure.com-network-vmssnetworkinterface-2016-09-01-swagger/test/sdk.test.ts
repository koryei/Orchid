import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  NETWORK_INTERFACE,
  NETWORK_INTERFACE_LIST,
  NIC_NAME,
  NIC_PATH,
  RESOURCE_GROUP,
  SCALE_SET,
  SUB_ID,
  VM_INDEX,
  VM_PATH,
} from "./fixtures";

interface Recorded {
  url: URL;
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
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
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

const SCALE_SET_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}";
const VM_TEMPLATE = `${SCALE_SET_TEMPLATE}/virtualMachines/{virtualmachineIndex}`;

const SCALE_SET_PARAMS = { resourceGroupName: RESOURCE_GROUP, virtualMachineScaleSetName: SCALE_SET } as const;
const VM_PARAMS = { ...SCALE_SET_PARAMS, virtualmachineIndex: VM_INDEX } as const;
const NIC_PARAMS = { ...VM_PARAMS, networkInterfaceName: NIC_NAME } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${SCALE_SET_TEMPLATE}/networkInterfaces`,
      `GET ${VM_TEMPLATE}/networkInterfaces`,
      `GET ${VM_TEMPLATE}/networkInterfaces/{networkInterfaceName}`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(3);
  });
});

describe("OrchidClient", () => {
  test("lists scale set network interfaces with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(NETWORK_INTERFACE_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listVirtualMachineScaleSetNetworkInterfaces(SCALE_SET_PARAMS);
    expect(result).toEqual(NETWORK_INTERFACE_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/microsoft.Compute/virtualMachineScaleSets/${SCALE_SET}/networkInterfaces`
    );
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2016-09-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("lists VM network interfaces scoping the path to the VM index", async () => {
    const { fetch, calls } = mockFetch(() => json(NETWORK_INTERFACE_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.listVirtualMachineScaleSetVmNetworkInterfaces(VM_PARAMS);
    expect(result.value?.[0]?.name).toBe(NIC_NAME);
    expect(calls[0]?.url.pathname).toBe(`${VM_PATH}/networkInterfaces`);
    expect(calls[0]?.url.searchParams.has("$expand")).toBe(false);
  });

  test("gets one network interface and forwards $expand", async () => {
    const { fetch, calls } = mockFetch(() => json(NETWORK_INTERFACE));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.getVirtualMachineScaleSetNetworkInterface(NIC_PARAMS, { expand: "ipConfigurations" });
    expect(result.properties?.macAddress).toBe("00-0D-3A-12-34-56");
    expect(calls[0]?.url.pathname).toBe(NIC_PATH);
    expect(calls[0]?.url.searchParams.get("$expand")).toBe("ipConfigurations");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2016-09-01");
  });

  test("honours an apiVersion override per call", async () => {
    const { fetch, calls } = mockFetch(() => json(NETWORK_INTERFACE));
    const client = createClient({ fetch, subscriptionId: SUB_ID, apiVersion: "2017-01-01" });
    await client.getVirtualMachineScaleSetNetworkInterface(NIC_PARAMS, { apiVersion: "2018-04-01" });
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-04-01");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(NETWORK_INTERFACE)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getVirtualMachineScaleSetNetworkInterface(NIC_PARAMS)).resolves.toEqual(NETWORK_INTERFACE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listVirtualMachineScaleSetNetworkInterfaces(SCALE_SET_PARAMS)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getVirtualMachineScaleSetNetworkInterface(NIC_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listVirtualMachineScaleSetNetworkInterfaces(SCALE_SET_PARAMS)).rejects.toThrow(
      "Malformed JSON response"
    );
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
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/networkInterfaces")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(
      client.listVirtualMachineScaleSetNetworkInterfaces(SCALE_SET_PARAMS, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(NETWORK_INTERFACE));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getVirtualMachineScaleSetNetworkInterface(NIC_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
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

  test("list handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(NETWORK_INTERFACE_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find(
      (entry) => entry.name === "network_interfaces_list_virtual_machine_scale_set_network_interfaces"
    );
    if (!tool) {
      throw new Error("scale set list tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      virtualMachineScaleSetName: SCALE_SET,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(NETWORK_INTERFACE_LIST));
  });

  test("get handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      virtualMachineScaleSetName: SCALE_SET,
      virtualmachineIndex: VM_INDEX,
      networkInterfaceName: NIC_NAME,
    };
    const invalid = await server.callTool("network_interfaces_get_virtual_machine_scale_set_network_interface", {
      ...base,
      virtualmachineIndex: "not-a-number",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("network_interfaces_get_virtual_machine_scale_set_network_interface", base);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("VM list tool dispatches to the VM-scoped endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json(NETWORK_INTERFACE_LIST));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const result = await server.callTool("network_interfaces_list_virtual_machine_scale_set_vm_network_interfaces", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      virtualMachineScaleSetName: SCALE_SET,
      virtualmachineIndex: VM_INDEX,
    });
    expect(result.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([`${VM_PATH}/networkInterfaces`]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
