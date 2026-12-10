import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ComputeClient,
  SDK_ENDPOINTS,
  createClient,
  createComputeApi,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, pathParameterNames } from "../src/mcp";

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

const SUB = "11111111-2222-3333-4444-555555555555";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.length).toBe(95);
    expect(keys).toContain("GET /providers/Microsoft.Compute/operations");
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/rollingUpgrades/cancel"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("ComputeClient", () => {
  test("Operations_List hits the default base URL with headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "Microsoft.Compute/virtualMachines/read" }] }));
    const client = new ComputeClient({ fetch });
    const result = await client.call("Operations_List");
    expect(result).toEqual({ value: [{ name: "Microsoft.Compute/virtualMachines/read" }] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://management.azure.com/providers/Microsoft.Compute/operations");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path and query parameters are interpolated and encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    await client.call("AvailabilitySets_List", {
      path: { subscriptionId: SUB, resourceGroupName: "my rg" },
      query: { "api-version": "2018-04-01" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/my%20rg/providers/Microsoft.Compute/availabilitySets`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-04-01");
  });

  test("PUT with a body sends JSON and returns the parsed resource", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "mySet", location: "westus" }));
    const client = new ComputeClient({ fetch });
    const result = await client.call("AvailabilitySets_CreateOrUpdate", {
      path: { subscriptionId: SUB, resourceGroupName: "rg", availabilitySetName: "mySet" },
      query: { "api-version": "2018-04-01" },
      body: { location: "westus", sku: { name: "Classic" } },
    });
    expect(result).toEqual({ name: "mySet", location: "westus" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({ location: "westus", sku: { name: "Classic" } });
  });

  test("missing path parameters are rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ComputeClient({ fetch });
    await expect(client.call("VirtualMachines_Get", { path: { subscriptionId: SUB } })).rejects.toThrow(
      "Missing required path parameter: resourceGroupName"
    );
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new ComputeClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.call("Usage_List", { path: { subscriptionId: SUB, location: "westus" } })
    ).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new ComputeClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("Images_List", { path: { subscriptionId: SUB } }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new ComputeClient({ fetch, maxRetries: 3 });
    await expect(client.call("Operations_List")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ComputeClient({ fetch, maxRetries: 0 });
    await expect(client.call("Operations_List")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = new ComputeClient({ fetch: fetchImpl, maxRetries: 0 });
    const pending = client.call("Operations_List", {}, { signal: controller.signal });
    controller.abort();
    const error = await pending.then(
      () => null,
      (reason: unknown) => reason
    );
    expect(error instanceof Error).toBe(true);
    expect((error as Error).message).toBe("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    expect(() =>
      new ComputeClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers/Microsoft.Compute/operations")
    ).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const client = new ComputeClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.call("Operations_List")).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("typed operation methods are generated for every endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const api = createComputeApi(new ComputeClient({ fetch }));
    await api.VirtualMachines_ListAll({ path: { subscriptionId: SUB } });
    await api.VirtualMachineSizes_List({ path: { subscriptionId: SUB, location: "eastus" } });
    expect(calls).toHaveLength(2);
    expect(calls[0]?.url).toBe(
      `https://management.azure.com/subscriptions/${SUB}/providers/Microsoft.Compute/virtualMachines`
    );
    expect(calls[1]?.url).toBe(
      `https://management.azure.com/subscriptions/${SUB}/providers/Microsoft.Compute/locations/eastus/vmSizes`
    );
    expect(Object.keys(api)).toHaveLength(SDK_ENDPOINTS.length);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.name).toBe(tool.name.toLowerCase());
    }
    expect(pathParameterNames(MCP_TOOLS[0]?.path ?? "")).toEqual([]);
  });

  test("path parameters are required by the tool schema", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "VirtualMachines_Get");
    if (!tool) throw new Error("VirtualMachines_Get tool missing");
    expect(tool.inputSchema.safeParse({ path: {} }).success).toBe(false);
    expect(
      tool.inputSchema.safeParse({ path: { subscriptionId: SUB, resourceGroupName: "rg", vmName: "vm" } }).success
    ).toBe(true);
    expect(tool.name).toBe("virtual_machines_get");
  });

  test("handler executes the SDK call and returns JSON text content", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "vm-1", location: "westus" }));
    const tools = createMcpTools(new ComputeClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "VirtualMachines_Get");
    if (!tool) throw new Error("VirtualMachines_Get tool missing");
    const result = await tool.handler({
      path: { subscriptionId: SUB, resourceGroupName: "rg", vmName: "vm-1" },
      query: { $expand: "instanceView" },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"name":"vm-1","location":"westus"}');
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("api-version")).toBe("2018-04-01");
    expect(url.searchParams.get("$expand")).toBe("instanceView");
  });

  test("handler reports HTTP failures and invalid input as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new ComputeClient({ fetch }));
    const invalid = await server.callTool("virtual_machines_get", { path: {} });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("virtual_machines_get", {
      path: { subscriptionId: SUB, resourceGroupName: "rg", vmName: "vm" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result while listTools stays complete", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new ComputeClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
