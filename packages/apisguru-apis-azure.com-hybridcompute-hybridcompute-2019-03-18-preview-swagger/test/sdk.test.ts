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

function endpointKeys(entries: readonly { method: string; path: string }[]): string[] {
  return entries.map((entry) => `${entry.method} ${entry.path}`).sort();
}

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg-hybrid";
const MACHINE_NAME = "hybrid-vm-1";
const MACHINE_TPL =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}";
const MACHINE_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.HybridCompute/machines/${MACHINE_NAME}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(endpointKeys(SDK_ENDPOINTS)).toEqual([
      `DELETE ${MACHINE_TPL}`,
      "GET /providers/Microsoft.HybridCompute/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.HybridCompute/machines",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines",
      `GET ${MACHINE_TPL}`,
      `PATCH ${MACHINE_TPL}`,
      `POST ${MACHINE_TPL}/reconnect`,
      `PUT ${MACHINE_TPL}`,
    ]);
    expect(SDK_ENDPOINTS).toHaveLength(8);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("HybridComputeClient", () => {
  test("listOperations targets the management host with api-version and decodes JSON", async () => {
    const payload = {
      value: [{ name: "Microsoft.HybridCompute/machines/read", display: { provider: "Microsoft.HybridCompute" } }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new HybridComputeClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.HybridCompute/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-03-18-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listMachinesByResourceGroup and listMachinesBySubscription build ARM paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listMachinesBySubscription(SUBSCRIPTION);
    await client.listMachinesByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.HybridCompute/machines`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.HybridCompute/machines`
    );
  });

  test("getMachine forwards $expand and createOrUpdateMachine sends a JSON body", async () => {
    const machine: Machine = {
      name: MACHINE_NAME,
      location: "westus2",
      properties: { status: "Connected", vmId: "vm-1" },
    };
    const { fetch, calls } = mockFetch(() => json(machine));
    const client = new HybridComputeClient({ fetch });
    const fetched = await client.getMachine(SUBSCRIPTION, RESOURCE_GROUP, MACHINE_NAME, {
      expand: "instanceView",
    });
    expect(fetched).toEqual(machine);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$expand")).toBe("instanceView");

    const created = await client.createOrUpdateMachine(SUBSCRIPTION, RESOURCE_GROUP, MACHINE_NAME, machine);
    expect(created).toEqual(machine);
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(machine);
  });

  test("updateMachine patches, reconnectMachine posts and deleteMachine resolves on 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 3 ? new Response(null, { status: 204 }) : json({ name: MACHINE_NAME })
    );
    const client = createClient({ fetch });
    await client.updateMachine(SUBSCRIPTION, RESOURCE_GROUP, MACHINE_NAME, { tags: { env: "test" } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { env: "test" } });

    const reconnected = await client.reconnectMachine(SUBSCRIPTION, RESOURCE_GROUP, MACHINE_NAME, {
      properties: { vmId: "vm-1" },
    });
    expect(reconnected).toEqual({ name: MACHINE_NAME });
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith(`/machines/${MACHINE_NAME}/reconnect`)).toBe(true);

    await expect(client.deleteMachine(SUBSCRIPTION, RESOURCE_GROUP, MACHINE_NAME)).resolves.toBeUndefined();
    expect(calls[2]?.method).toBe("DELETE");
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(MACHINE_PATH);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const machines = { value: [{ name: MACHINE_NAME, location: "westus2" }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(machines)
    );
    const client = new HybridComputeClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listMachinesBySubscription(SUBSCRIPTION)).resolves.toEqual(machines);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new HybridComputeClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listMachinesBySubscription(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and non-HTTP base URLs", async () => {
    const traversal = new HybridComputeClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getMachine(SUBSCRIPTION, RESOURCE_GROUP, "..")).rejects.toThrow(
      "Path traversal segment rejected"
    );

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
    expect(endpointKeys(MCP_TOOLS)).toEqual(endpointKeys(SDK_ENDPOINTS));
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
    const invalid = await server.callTool("machines_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "",
      name: MACHINE_NAME,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("machines_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      name: MACHINE_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("machines_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: MACHINE_NAME, location: "westus2" }));
    const server = createMcpServer(new HybridComputeClient({ fetch }));
    const result = await server.callTool("machines_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      name: MACHINE_NAME,
      body: { location: "westus2", properties: { vmId: "vm-1" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus2",
      properties: { vmId: "vm-1" },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});
