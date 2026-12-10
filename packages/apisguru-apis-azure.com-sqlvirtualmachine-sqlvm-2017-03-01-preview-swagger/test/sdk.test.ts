import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type AvailabilityGroupListener,
  type FetchLike,
  type SqlVirtualMachine,
  type SqlVirtualMachineGroup,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const SUB = "00000000-1111-2222-3333-444444444444";
const RG = "testrg";
const GROUP = "testvmgroup";
const LISTENER = "agl-test";
const VM = "testvm";

const GROUP_RESOURCE: SqlVirtualMachineGroup = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachineGroups/${GROUP}`,
  location: "northeurope",
  name: GROUP,
  properties: { provisioningState: "Succeeded", sqlImageOffer: "SQL2016-WS2016", sqlImageSku: "Enterprise" },
  type: "Microsoft.SqlVirtualMachine/sqlVirtualMachineGroups",
};

const LISTENER_RESOURCE: AvailabilityGroupListener = {
  id: `${GROUP_RESOURCE.id}/availabilityGroupListeners/${LISTENER}`,
  name: LISTENER,
  properties: { availabilityGroupName: "ag-test", port: 1433, provisioningState: "Succeeded" },
  type: "Microsoft.SqlVirtualMachine/sqlVirtualMachineGroups/availabilityGroupListeners",
};

const VM_RESOURCE: SqlVirtualMachine = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachines/${VM}`,
  location: "northeurope",
  name: VM,
  properties: {
    provisioningState: "Succeeded",
    sqlImageOffer: "SQL2016-WS2016",
    sqlImageSku: "Enterprise",
    sqlServerLicenseType: "PAYG",
  },
  type: "Microsoft.SqlVirtualMachine/sqlVirtualMachines",
};

const GROUP_BASE = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachineGroups/${GROUP}`;
const VM_BASE = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachines/${VM}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(18);
    expect(new Set(keys).size).toBe(18);
    expect(keys).toContain("GET /providers/Microsoft.SqlVirtualMachine/operations");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachineGroups/{sqlVirtualMachineGroupName}/availabilityGroupListeners/{availabilityGroupListenerName}"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.SqlVirtualMachine/sqlVirtualMachines/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.SqlVirtualMachine/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-03-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("subscription-wide list operations interpolate and encode the subscription id", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [GROUP_RESOURCE] }));
    const client = createClient({ fetch });
    const result = await client.sqlVirtualMachineGroupsList({ subscriptionId: "sub id" });
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachineGroups"
    );
    const second = mockFetch(() => json({ value: [VM_RESOURCE] }));
    await createClient({ fetch: second.fetch }).sqlVirtualMachinesList({ subscriptionId: SUB });
    expect(new URL(second.calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachines`
    );
  });

  test("resource-group list operations build the provider scoped path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.sqlVirtualMachineGroupsListByResourceGroup({ subscriptionId: SUB, resourceGroupName: RG });
    await client.sqlVirtualMachinesListByResourceGroup({ subscriptionId: SUB, resourceGroupName: RG });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachineGroups`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachines`
    );
  });

  test("group CRUD methods use GET/PUT/PATCH/DELETE and serialize bodies", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 4 ? new Response(null, { status: 204 }) : json(GROUP_RESOURCE, call === 2 ? 201 : 200)
    );
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const params = { subscriptionId: SUB, resourceGroupName: RG, sqlVirtualMachineGroupName: GROUP };
    await client.sqlVirtualMachineGroupsGet(params);
    await client.sqlVirtualMachineGroupsCreateOrUpdate(params, GROUP_RESOURCE);
    await client.sqlVirtualMachineGroupsUpdate(params, { tags: { mytag: "myval" } });
    await client.sqlVirtualMachineGroupsDelete(params);

    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH", "DELETE"]);
    expect(calls.every((call) => new URL(call.url).pathname === GROUP_BASE)).toBe(true);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[1]?.body ?? "null")).toEqual(GROUP_RESOURCE);
    expect(JSON.parse(calls[2]?.body ?? "null")).toEqual({ tags: { mytag: "myval" } });
    expect(calls[3]?.body).toBeNull();
  });

  test("availability group listener methods target the nested collection", async () => {
    const listResult = { value: [LISTENER_RESOURCE] };
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) {
        return json(listResult);
      }
      if (call === 4) {
        return new Response(null, { status: 200 });
      }
      return json(LISTENER_RESOURCE);
    });
    const client = new OrchidClient({ fetch });
    const params = {
      subscriptionId: SUB,
      resourceGroupName: RG,
      sqlVirtualMachineGroupName: GROUP,
      availabilityGroupListenerName: LISTENER,
    };
    const listed = await client.availabilityGroupListenersListByGroup(params);
    expect(listed).toEqual(listResult);
    await client.availabilityGroupListenersGet(params);
    await client.availabilityGroupListenersCreateOrUpdate(params, LISTENER_RESOURCE);
    const deleted = await client.availabilityGroupListenersDelete(params);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${GROUP_BASE}/availabilityGroupListeners`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${GROUP_BASE}/availabilityGroupListeners/${LISTENER}`);
  });

  test("SQL virtual machine methods support $expand and the group scoped list", async () => {
    const { fetch, calls } = mockFetch(() => json(VM_RESOURCE));
    const client = new OrchidClient({ fetch });
    const params = { subscriptionId: SUB, resourceGroupName: RG, sqlVirtualMachineName: VM };
    await client.sqlVirtualMachinesGet({ ...params, expand: "autoBackupSettings" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$expand")).toBe("autoBackupSettings");
    await client.sqlVirtualMachinesCreateOrUpdate(params, VM_RESOURCE);
    await client.sqlVirtualMachinesUpdate(params, { tags: { team: "data" } });
    await client.sqlVirtualMachinesListBySqlVmGroup({
      subscriptionId: SUB,
      resourceGroupName: RG,
      sqlVirtualMachineGroupName: GROUP,
    });
    await client.sqlVirtualMachinesDelete(params);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(VM_BASE);
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH", "GET", "DELETE"]);
    expect(new URL(calls[3]?.url ?? "").pathname).toBe(`${GROUP_BASE}/sqlVirtualMachines`);
    expect(JSON.parse(calls[2]?.body ?? "null")).toEqual({ tags: { team: "data" } });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(GROUP_RESOURCE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.sqlVirtualMachineGroupsGet({
        subscriptionId: SUB,
        resourceGroupName: RG,
        sqlVirtualMachineGroupName: GROUP,
      })
    ).resolves.toEqual(GROUP_RESOURCE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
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
    await expect(client.operationsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, unsupported protocols and CRLF headers", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.SqlVirtualMachine/operations")).toThrow(
      "Unsupported protocol"
    );
    const httpClient = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      httpClient.sqlVirtualMachineGroupsList({ subscriptionId: "" })
    ).rejects.toThrow("Missing required path parameter");
    const crlfClient = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(crlfClient.operationsList()).rejects.toThrow("Invalid CRLF sequence");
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
    expect(MCP_TOOLS).toHaveLength(18);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(18);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.SqlVirtualMachine/operations/read" }] };
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch(() => json(payload)).fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("sql_virtual_machines_get validates input strictly and reports HTTP failures", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json({ message: "nope" }, 401)).fetch })
    );
    const invalid = await server.callTool("sql_virtual_machines_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("sql_virtual_machines_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      sqlVirtualMachineName: VM,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create tool forwards the validated body to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json(VM_RESOURCE, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("sql_virtual_machines_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      sqlVirtualMachineName: VM,
      body: { location: "northeurope", properties: { sqlServerLicenseType: "PAYG" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(VM_BASE);
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({
      location: "northeurope",
      properties: { sqlServerLicenseType: "PAYG" },
    });
  });

  test("availability_group_listeners_delete serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "availability_group_listeners_delete");
    if (!tool) {
      throw new Error("availability_group_listeners_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      sqlVirtualMachineGroupName: GROUP,
      availabilityGroupListenerName: LISTENER,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("listTools enumerates every tool and unknown tools error", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch })
    );
    expect(server.listTools()).toHaveLength(18);
    expect(server.listTools().every((tool) => typeof tool.inputSchema.safeParse === "function")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });
});
