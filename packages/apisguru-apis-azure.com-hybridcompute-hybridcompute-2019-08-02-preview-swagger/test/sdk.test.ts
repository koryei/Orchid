import { describe, expect, test } from "bun:test";
import {
  ApiError,
  HybridComputeClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Machine,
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
const RESOURCE_GROUP = "myResourceGroup";
const MACHINE = "myMachine";
const EXTENSION = "MMA";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.HybridCompute/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.HybridCompute/machines",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}/extensions",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}/extensions/{extensionName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}/extensions/{extensionName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}/extensions/{extensionName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}/extensions/{extensionName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}/reconnect",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("HybridComputeClient", () => {
  test("listOperations targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ name: "Microsoft.HybridCompute/machines/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new HybridComputeClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.HybridCompute/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-08-02-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getMachine forwards $expand and keeps the machine path", async () => {
    const machine: Machine = { location: "eastus2euap", name: MACHINE };
    const { fetch, calls } = mockFetch(() => json(machine));
    const client = createClient({ fetch });
    const result = await client.getMachine(SUBSCRIPTION, RESOURCE_GROUP, MACHINE, {
      expand: "instanceView",
    });
    expect(result).toEqual(machine);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.HybridCompute/machines/${MACHINE}`
    );
    expect(url.searchParams.get("$expand")).toBe("instanceView");
    expect(url.searchParams.get("api-version")).toBe("2019-08-02-preview");
  });

  test("listMachinesByResourceGroup and listMachinesBySubscription hit distinct paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new HybridComputeClient({ fetch });
    await client.listMachinesBySubscription(SUBSCRIPTION);
    await client.listMachinesByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.HybridCompute/machines`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.HybridCompute/machines`
    );
  });

  test("createOrUpdateMachine sends a JSON body and updateMachine uses PATCH", async () => {
    const { fetch, calls } = mockFetch(() => json({ location: "eastus2euap" }));
    const client = createClient({ fetch });
    await client.createOrUpdateMachine(SUBSCRIPTION, RESOURCE_GROUP, MACHINE, {
      location: "eastus2euap",
      properties: { clientPublicKey: "key" },
    });
    await client.updateMachine(SUBSCRIPTION, RESOURCE_GROUP, MACHINE, {
      properties: { physicalLocation: "dc-1" },
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "eastus2euap",
      properties: { clientPublicKey: "key" },
    });
    expect(calls[1]?.method).toBe("PATCH");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ properties: { physicalLocation: "dc-1" } });
  });

  test("deleteMachine and deleteMachineExtension resolve on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new HybridComputeClient({ fetch });
    await expect(client.deleteMachine(SUBSCRIPTION, RESOURCE_GROUP, MACHINE)).resolves.toBeUndefined();
    await expect(
      client.deleteMachineExtension(SUBSCRIPTION, RESOURCE_GROUP, MACHINE, EXTENSION)
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith(`/extensions/${EXTENSION}`)).toBe(true);
  });

  test("reconnectMachine posts the reconnect body", async () => {
    const { fetch, calls } = mockFetch(() => json({ location: "eastus2euap" }));
    const client = createClient({ fetch });
    await client.reconnectMachine(SUBSCRIPTION, RESOURCE_GROUP, MACHINE, {
      properties: { vmId: "vm-1" },
    });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith(`/machines/${MACHINE}/reconnect`)).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { vmId: "vm-1" } });
  });

  test("machine extension CRUD uses the extension path for GET, PUT and PATCH", async () => {
    const { fetch, calls } = mockFetch(() => json({ location: "eastus2euap" }));
    const client = new HybridComputeClient({ fetch });
    await client.listMachineExtensions(SUBSCRIPTION, RESOURCE_GROUP, MACHINE, { expand: "view" });
    await client.getMachineExtension(SUBSCRIPTION, RESOURCE_GROUP, MACHINE, EXTENSION);
    await client.createOrUpdateMachineExtension(SUBSCRIPTION, RESOURCE_GROUP, MACHINE, EXTENSION, {
      location: "eastus2euap",
    });
    await client.updateMachineExtension(SUBSCRIPTION, RESOURCE_GROUP, MACHINE, EXTENSION, {
      tags: { env: "test" },
    });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$expand")).toBe("view");
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "PATCH"]);
    expect(new URL(calls[3]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.HybridCompute/machines/${MACHINE}/extensions/${EXTENSION}`
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new HybridComputeClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listMachinesBySubscription(SUBSCRIPTION)).resolves.toEqual({ value: [] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new HybridComputeClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new HybridComputeClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.getMachine(SUBSCRIPTION, RESOURCE_GROUP, "../secrets")
    ).rejects.toThrow("Path traversal segment rejected");

    const malformed = new HybridComputeClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() => new HybridComputeClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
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

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new HybridComputeClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"op\"}]}");
  });

  test("machines_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new HybridComputeClient({ fetch }));
    const invalid = await server.callTool("machines_get", { subscriptionId: "", resourceGroupName: "rg", name: "m" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("machines_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      name: MACHINE,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("machines_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ location: "eastus2euap" }));
    const server = createMcpServer(new HybridComputeClient({ fetch }));
    const result = await server.callTool("machines_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      name: MACHINE,
      body: { location: "eastus2euap" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "eastus2euap" });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
  });

  test("machine_extensions_delete handler deletes and returns null payload", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new HybridComputeClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "machine_extensions_delete");
    if (!tool) {
      throw new Error("machine_extensions_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      name: MACHINE,
      extensionName: EXTENSION,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
