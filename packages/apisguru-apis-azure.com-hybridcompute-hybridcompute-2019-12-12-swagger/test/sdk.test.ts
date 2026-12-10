import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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
    const body = typeof init?.body === "string" ? init.body : null;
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

const SUB = "b5e4748c-f69a-467c-8749-e2f9c8cd3db0";
const RG = "myResourceGroup";
const MACHINE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}";
const EXTENSION = `${MACHINE}/extensions/{extensionName}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.HybridCompute/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.HybridCompute/machines",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines",
      `DELETE ${MACHINE}`,
      `GET ${MACHINE}`,
      `PATCH ${MACHINE}`,
      `PUT ${MACHINE}`,
      `GET ${MACHINE}/extensions`,
      `DELETE ${EXTENSION}`,
      `GET ${EXTENSION}`,
      `PATCH ${EXTENSION}`,
      `PUT ${EXTENSION}`,
      `POST ${MACHINE}/reconnect`,
    ]);
    expect(new Set(keys).size).toBe(13);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listOperations hits the operations path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "read", origin: "user" }] }));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result.value?.[0]?.name).toBe("read");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.HybridCompute/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-12-12");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listMachinesBySubscription interpolates the subscription path segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ location: "eastus2euap" }] }));
    const client = createClient({ fetch });
    const result = await client.listMachinesBySubscription({ subscriptionId: SUB });
    expect(result.value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.HybridCompute/machines`
    );
  });

  test("getMachine forwards $expand and encodes the machine name", async () => {
    const { fetch, calls } = mockFetch(() => json({ location: "westus2", name: "my machine" }));
    const client = new OrchidClient({ fetch });
    const machine = await client.getMachine({
      subscriptionId: SUB,
      resourceGroupName: RG,
      name: "my machine",
      expand: "instanceView",
    });
    expect(machine.name).toBe("my machine");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.HybridCompute/machines/my%20machine`
    );
    expect(url.searchParams.get("$expand")).toBe("instanceView");
  });

  test("createOrUpdateMachine sends the JSON body with PUT", async () => {
    const { fetch, calls } = mockFetch(() => json({ location: "eastus2euap", name: "myMachine" }));
    const client = new OrchidClient({ fetch });
    const body = { location: "eastus2euap", properties: { vmId: "vm-1" } };
    await client.createOrUpdateMachine({ subscriptionId: SUB, resourceGroupName: RG, name: "myMachine", body });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("updateMachine uses PATCH and deleteMachine resolves on 204", async () => {
    const patch = mockFetch(() => json({ location: "eastus2euap" }));
    const patcher = new OrchidClient({ fetch: patch.fetch });
    await patcher.updateMachine({
      subscriptionId: SUB,
      resourceGroupName: RG,
      name: "myMachine",
      body: { tags: { env: "test" } },
    });
    expect(patch.calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(patch.calls[0]?.body ?? "{}")).toEqual({ tags: { env: "test" } });

    const del = mockFetch(() => new Response(null, { status: 204 }));
    const deleter = new OrchidClient({ fetch: del.fetch });
    await expect(
      deleter.deleteMachine({ subscriptionId: SUB, resourceGroupName: RG, name: "myMachine" })
    ).resolves.toBeUndefined();
    expect(del.calls[0]?.method).toBe("DELETE");
  });

  test("reconnectMachine posts the reconnect body", async () => {
    const { fetch, calls } = mockFetch(() => json({ location: "eastus2euap" }));
    const client = new OrchidClient({ fetch });
    await client.reconnectMachine({
      subscriptionId: SUB,
      resourceGroupName: RG,
      name: "myMachine",
      body: { properties: { vmId: "vm-1" } },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname.endsWith("/machines/myMachine/reconnect")).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { vmId: "vm-1" } });
  });

  test("extension operations address the nested extension path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [], name: "CustomScriptExtension" }));
    const client = new OrchidClient({ fetch });
    const scope = {
      subscriptionId: SUB,
      resourceGroupName: RG,
      name: "extdemo",
      extensionName: "CustomScriptExtension",
    };
    await client.listMachineExtensions(scope);
    await client.getMachineExtension(scope);
    await client.createOrUpdateMachineExtension({ ...scope, body: { location: "eastus2euap" } });
    await client.updateMachineExtension({ ...scope, body: { properties: { forceUpdateTag: "v2" } } });
    await client.deleteMachineExtension(scope);
    const expected = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.HybridCompute/machines/extdemo/extensions/CustomScriptExtension`;
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `${expected.slice(0, expected.lastIndexOf("/"))}`,
      expected,
      expected,
      expected,
      expected,
    ]);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "PATCH", "DELETE"]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting 503 retries", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listOperations()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and unsafe path parameters", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.HybridCompute/operations")).toThrow(
      "Unsupported protocol"
    );
    const safe = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      safe.getMachine({ subscriptionId: SUB, resourceGroupName: RG, name: "../admin" })
    ).rejects.toThrow("Invalid path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual(sdkKeys);
    expect(MCP_TOOLS).toHaveLength(13);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("machine_extensions_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ location: "eastus2euap", name: "CustomScriptExtension" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "machine_extensions_get");
    if (!tool) {
      throw new Error("machine_extensions_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      name: "extdemo",
      extensionName: "CustomScriptExtension",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      location: "eastus2euap",
      name: "CustomScriptExtension",
    });
    expect(calls).toHaveLength(1);
  });

  test("machines_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("machines_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("machines_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      name: "myMachine",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("machines_delete handler reports the deleted operation", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("machines_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      name: "myMachine",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      deleted: true,
      operationId: "Machines_Delete",
    });
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("unknown tools return an error result and listTools reports all tools", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
    expect(server.name).toBe("apisguru-apis-azure.com-hybridcompute-hybridcompute-2019-12-12-swagger");
  });
});
