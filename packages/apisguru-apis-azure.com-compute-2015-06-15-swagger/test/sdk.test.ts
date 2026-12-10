import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

type Recorded = { url: string; method: string; headers: Headers; body: string | null };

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
      body: typeof init?.body === "string" ? init.body : null,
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

const SUBSCRIPTION = "sub-1234";
const baseOptions = { subscriptionId: SUBSCRIPTION, token: "token-abc", maxRetries: 0 } as const;

describe("SDK endpoint manifest", () => {
  test("lists every operation exactly once with a method, path and operationId", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.length).toBe(55);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.some((endpoint) => endpoint.method === "PATCH")).toBe(true);
    expect(SDK_ENDPOINTS.some((endpoint) => endpoint.method === "DELETE")).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listVirtualMachines fills path params, api-version and auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "vm-1" }] }));
    const client = new OrchidClient({ ...baseOptions, fetch });
    const result = await client.listVirtualMachines("my-rg");
    expect(result.value).toEqual([{ name: "vm-1" }]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1234/resourceGroups/my-rg/providers/Microsoft.Compute/virtualMachines"
    );
    expect(url.searchParams.get("api-version")).toBe("2015-06-15");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getVirtualMachine forwards the expand query parameter and encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "vm 1", location: "westus" }));
    const client = createClient({ ...baseOptions, fetch });
    await client.getVirtualMachine("rg one", "vm 1", "instanceView");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("/resourceGroups/rg%20one/");
    expect(url.pathname.endsWith("/virtualMachines/vm%201")).toBe(true);
    expect(url.searchParams.get("$expand")).toBe("instanceView");
  });

  test("createOrUpdateVirtualMachine sends a JSON body with content-type", async () => {
    const payload = { location: "westus", properties: { hardwareProfile: { vmSize: "Standard_D1" } } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ ...baseOptions, fetch });
    const created = await client.createOrUpdateVirtualMachine("rg", "vm-1", payload);
    expect(created).toEqual(payload);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("invoke dispatches by operationId and rejects unknown ids", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ ...baseOptions, fetch });
    await client.invoke("VirtualMachineScaleSets_ListAll");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1234/providers/Microsoft.Compute/virtualMachineScaleSets"
    );
    expect(() => client.invoke("Nope_Missing")).toThrow("Unknown operationId: Nope_Missing");
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ ...baseOptions, fetch, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.listUsages("westus")).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces an ApiError with status and body", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unavailable" }, 503));
    const client = new OrchidClient({ ...baseOptions, fetch, maxRetries: 1, baseDelayMs: 1 });
    const error = await client.getAvailabilitySet("rg", "as-1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry client errors such as 401", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ ...baseOptions, fetch, maxRetries: 3 });
    await expect(client.startVirtualMachine("rg", "vm-1")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ ...baseOptions, fetch });
    await expect(client.listPublishers("westus")).rejects.toThrow("Malformed JSON response");
  });

  test("blocks SSRF via protocol and path traversal inputs", () => {
    const client = new OrchidClient({ subscriptionId: SUBSCRIPTION });
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.resolvePath("/subscriptions/{subscriptionId}/x", { subscriptionId: "../evil" })).toThrow(
      "Invalid path parameter"
    );
    expect(() => client.resolvePath("/x/{resourceGroupName}", {})).toThrow("Missing required path parameter");
  });

  test("rejects CRLF in header values", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ ...baseOptions, fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.listUsages("westus")).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ ...baseOptions, fetch: fetchImpl });
    await expect(client.listUsages("westus", { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per SDK endpoint with strict Zod schemas and handlers", () => {
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("virtual_machines_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "vm-1" }));
    const tools = createMcpTools(new OrchidClient({ ...baseOptions, fetch }));
    const tool = tools.find((entry) => entry.name === "virtual_machines_get");
    if (!tool) {
      throw new Error("virtual_machines_get tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg", vmName: "vm-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"name":"vm-1"}');
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1234/resourceGroups/rg/providers/Microsoft.Compute/virtualMachines/vm-1"
    );
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ ...baseOptions, fetch }));
    const invalid = await server.callTool("virtual_machines_get", { vmName: "vm-1" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text.startsWith("Invalid input:")).toBe(true);
    const failure = await server.callTool("virtual_machines_get", { resourceGroupName: "rg", vmName: "vm-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("posts bodies for long-running operations and lists tools", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "Succeeded" }));
    const server = createMcpServer(new OrchidClient({ ...baseOptions, fetch }));
    const result = await server.callTool("virtual_machine_scale_sets_start", {
      resourceGroupName: "rg",
      vmScaleSetName: "ss",
      body: { instanceIds: ["0", "1"] },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/virtualMachineScaleSets/ss/start")).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ instanceIds: ["0", "1"] });
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ subscriptionId: SUBSCRIPTION }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});
