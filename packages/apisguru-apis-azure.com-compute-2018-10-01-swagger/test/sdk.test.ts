import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, pathParamNames, toolName } from "../src/mcp";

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
    calls.push({
      url: url.toString(),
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

const VM_LIST = {
  value: [
    {
      id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Compute/virtualMachines/vm1",
      location: "eastus",
      name: "vm1",
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers 100% of the OpenAPI operations with unique keys", () => {
    expect(SDK_ENDPOINTS.length).toBe(97);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /providers/Microsoft.Compute/operations");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/restart"
    );
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(endpoint.path.startsWith("/")).toBe(true);
    }
  });
});

describe("OrchidClient", () => {
  test("operations list hits the ARM root with api-version and Accept", async () => {
    const payload = { value: [{ name: "Microsoft.Compute/virtualMachines/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.requestOperation("GET", "/providers/Microsoft.Compute/operations");
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Compute/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("expands and encodes path parameters for virtual machine get", async () => {
    const vm = { name: "vm 1", location: "eastus" };
    const { fetch, calls } = mockFetch(() => json(vm));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.requestOperation(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}",
      { subscriptionId: "sub", resourceGroupName: "rg", vmName: "vm 1" },
      { query: { $expand: "instanceView" } }
    );
    expect(result).toEqual(vm);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Compute/virtualMachines/vm%201"
    );
    expect(url.searchParams.get("$expand")).toBe("instanceView");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("sends a JSON body on PUT create or update", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "vm1" }, 201));
    const client = new OrchidClient({ fetch });
    await client.requestOperation(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}",
      { subscriptionId: "s", resourceGroupName: "rg", vmName: "vm1" },
      { body: { location: "eastus" } }
    );
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ location: "eastus" }));
  });

  test("tolerates an empty 204 response for delete", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.requestOperation(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets/{availabilitySetName}",
      { subscriptionId: "s", resourceGroupName: "rg", availabilitySetName: "as" }
    );
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(VM_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.requestOperation(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/virtualMachines",
      { subscriptionId: "s" }
    );
    expect(result).toEqual(VM_LIST);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .requestOperation("GET", "/providers/Microsoft.Compute/operations")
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
    await expect(client.requestOperation("GET", "/providers/Microsoft.Compute/operations")).rejects.toThrow(
      "HTTP 400"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.requestOperation("GET", "/providers/Microsoft.Compute/operations")
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and bad protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Compute/operations")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient();
    expect(() => httpsClient.expandPath("/a/{b}", {})).toThrow("Missing required path parameter");
    expect(() => httpsClient.expandPath("/a/{b}", { b: "" })).toThrow("Missing required path parameter");
  });

  test("blocks SSRF via absolute URLs and path traversal", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("https://evil.test/steal")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("//evil.test/steal")).toThrow("SSRF blocked");
    const traversed = client.buildUrl("../../steal");
    expect(traversed.origin).toBe("https://management.azure.com");
    expect(traversed.pathname).toBe("/steal");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, accessToken: "tok\r\nX-Injected: 1", maxRetries: 0 });
    await expect(client.requestOperation("GET", "/providers/Microsoft.Compute/operations")).rejects.toThrow(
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
      client.requestOperation("GET", "/providers/Microsoft.Compute/operations", {}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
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
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toContain("VirtualMachines_ListAll");
  });

  test("path helpers extract parameters and derive snake_case names", () => {
    expect(pathParamNames("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}")).toEqual([
      "subscriptionId",
      "resourceGroupName",
    ]);
    expect(toolName("VirtualMachineScaleSetVMs_GetInstanceView")).toBe(
      "virtual_machine_scale_set_vms_get_instance_view"
    );
  });

  test("virtual_machines_list_all handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(VM_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "VirtualMachines_ListAll");
    if (!tool) {
      throw new Error("VirtualMachines_ListAll tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(VM_LIST));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.Compute/virtualMachines"
    );
  });

  test("validates input and reports HTTP failures as errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "VirtualMachines_Get");
    if (!tool) {
      throw new Error("VirtualMachines_Get tool missing");
    }
    const invalid = await server.callTool(tool.name, { subscriptionId: "s", resourceGroupName: "rg" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool(tool.name, {
      subscriptionId: "s",
      resourceGroupName: "rg",
      vmName: "vm1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("callTool dispatches by name and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(VM_LIST)).fetch }));
    const ok = await server.callTool("virtual_machines_list_all", { subscriptionId: "sub" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(VM_LIST));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("reimage handler forwards the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "VirtualMachines_Reimage");
    if (!tool) {
      throw new Error("VirtualMachines_Reimage tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "s",
      resourceGroupName: "rg",
      vmName: "vm1",
      body: { tempDisk: true },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe(JSON.stringify({ tempDisk: true }));
  });
});
