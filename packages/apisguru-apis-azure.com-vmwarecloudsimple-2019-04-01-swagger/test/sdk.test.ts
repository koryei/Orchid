import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type VirtualMachine,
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

const VM: VirtualMachine = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.VMwareCloudSimple/virtualMachines/vm-1",
  location: "westus2",
  name: "vm-1",
  properties: {
    amountOfRam: 4096,
    numberOfCores: 2,
    privateCloudId: "/subscriptions/sub/providers/Microsoft.VMwareCloudSimple/locations/westus2/privateClouds/pc",
    provisioningState: "Succeeded",
    status: "running",
  },
  type: "Microsoft.VMwareCloudSimple/virtualMachines",
};

const OP_RESOURCE = {
  id: "/subscriptions/sub/providers/microsoft.vmwarecloudsimple/locations/westus2/operationresults/op-1",
  name: "op-1",
  status: "Succeeded",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(34);
    expect(new Set(keys).size).toBe(34);
    expect(keys).toContain("GET /providers/Microsoft.VMwareCloudSimple/operations");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VMwareCloudSimple/virtualMachines/{virtualMachineName}"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VMwareCloudSimple/virtualMachines/{virtualMachineName}/stop"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.VMwareCloudSimple/virtualMachines/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.VMwareCloudSimple/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("virtualMachinesListByResourceGroup interpolates and encodes path params plus list query", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [VM] }));
    const client = createClient({ fetch });
    const result = await client.virtualMachinesListByResourceGroup({
      subscriptionId: "sub id",
      resourceGroupName: "rg/one",
      filter: "name eq 'vm-1'",
      top: 5,
    });
    expect(result.value?.[0]?.name).toBe("vm-1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%2Fone/providers/Microsoft.VMwareCloudSimple/virtualMachines"
    );
    expect(url.searchParams.get("$filter")).toBe("name eq 'vm-1'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
  });

  test("virtualMachinesGet uses GET and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(VM));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.virtualMachinesGet({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      virtualMachineName: "vm-1",
    });
    expect(result).toEqual(VM);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.VMwareCloudSimple/virtualMachines/vm-1"
    );
  });

  test("virtualMachinesCreateOrUpdate issues PUT with a JSON body and referer header", async () => {
    const { fetch, calls } = mockFetch(() => json(VM, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualMachinesCreateOrUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      virtualMachineName: "vm-1",
      referer: "https://management.azure.com/",
      body: VM,
    });
    expect(result.name).toBe("vm-1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Referer")).toBe("https://management.azure.com/");
    expect(calls[0]?.body).toBe(JSON.stringify(VM));
  });

  test("virtualMachinesStop sends the mode query and body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualMachinesStop({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      virtualMachineName: "vm-1",
      mode: "suspend",
      body: { mode: "suspend" },
    });
    expect(result).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname.endsWith("/virtualMachines/vm-1/stop")).toBe(true);
    expect(url.searchParams.get("mode")).toBe("suspend");
    expect(calls[0]?.body).toBe(JSON.stringify({ mode: "suspend" }));
  });

  test("virtualMachinesDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualMachinesDelete({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      virtualMachineName: "vm-1",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("operationsGet returns the async operation resource", async () => {
    const { fetch, calls } = mockFetch(() => json(OP_RESOURCE));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsGet({
      subscriptionId: "sub",
      regionId: "westus2",
      operationId: "op-1",
      referer: "https://management.azure.com/",
    });
    expect(result).toEqual(OP_RESOURCE);
    expect(calls[0]?.headers.get("Referer")).toBe("https://management.azure.com/");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.VMwareCloudSimple/locations/westus2/operationResults/op-1"
    );
  });

  test("private cloud scoped getters build the nested private cloud path", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "resgroup-26" }));
    const client = new OrchidClient({ fetch });
    await client.resourcePoolsGet({
      subscriptionId: "sub",
      regionId: "westus2",
      pcName: "pc",
      resourcePoolName: "resgroup-26",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.VMwareCloudSimple/locations/westus2/privateClouds/pc/resourcePools/resgroup-26"
    );
  });

  test("virtualMachineTemplatesList sends the required resourcePoolName query", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.virtualMachineTemplatesList({
      subscriptionId: "sub",
      regionId: "westus2",
      pcName: "pc",
      resourcePoolName: "resgroup-26",
    });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("resourcePoolName")).toBe("resgroup-26");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(VM)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.virtualMachinesGet({ subscriptionId: "s", resourceGroupName: "rg", virtualMachineName: "vm-1" })
    ).resolves.toEqual(VM);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.VMwareCloudSimple/operations")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      client.virtualMachinesGet({ subscriptionId: "", resourceGroupName: "rg", virtualMachineName: "vm" })
    ).toThrow("Missing required path parameter");
  });

  test("rejects CRLF injection in configured header values", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(34);
    expect(new Set(keys).size).toBe(34);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.VMwareCloudSimple/privateClouds/read" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("virtual_machines_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("virtual_machines_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("virtual_machines_get", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      virtualMachineName: "vm-1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("virtual_machines_start returns serialized data and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("virtual_machines_start", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      virtualMachineName: "vm-1",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("POST");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(34);
  });

  test("virtual_machines_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "virtual_machines_delete");
    if (!tool) {
      throw new Error("virtual_machines_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      virtualMachineName: "vm-1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
