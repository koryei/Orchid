import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type NetworkInterface,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "rg-orchid";
const NIC = "nic-orchid";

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

const nicFixture: NetworkInterface = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/networkInterfaces/${NIC}`,
  name: NIC,
  location: "westeurope",
  properties: {
    macAddress: "00-11-22-33-44-55",
    primary: true,
    ipConfigurations: [{ name: "ipconfig1", properties: { privateIPAddress: "10.0.0.4" } }],
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkInterfaces",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAll hits the subscription-wide path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [nicFixture], nextLink: "https://next" }));
    const client = new OrchidClient({ fetch });
    const result = await client.listAll(SUB);
    expect(result.value).toHaveLength(1);
    expect(result.nextLink).toBe("https://next");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/networkInterfaces`);
    expect(url.searchParams.get("api-version")).toBe("2015-06-15");
  });

  test("list scopes to the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.list(SUB, RG);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/networkInterfaces`
    );
    expect(url.searchParams.get("api-version")).toBe("2015-06-15");
  });

  test("get encodes path segments and forwards $expand", async () => {
    const { fetch, calls } = mockFetch(() => json(nicFixture));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/arm/" });
    const result = await client.get(SUB, "rg with space", NIC, { expand: "ipConfigurations" });
    expect(result.name).toBe(NIC);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      `/arm/subscriptions/${SUB}/resourceGroups/rg%20with%20space/providers/Microsoft.Network/networkInterfaces/${NIC}`
    );
    expect(url.searchParams.get("$expand")).toBe("ipConfigurations");
  });

  test("createOrUpdate sends a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json(nicFixture, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdate(SUB, RG, NIC, { location: "westeurope" });
    expect(created.name).toBe(NIC);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westeurope" });
  });

  test("delete resolves on 204 with an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.delete(SUB, RG, NIC)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toContain(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/networkInterfaces/${NIC}`
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAll(SUB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.get(SUB, RG, NIC).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.list(SUB, RG)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.get(SUB, RG, NIC)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listAll(SUB, {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path params", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const https = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(https.listAll("")).rejects.toThrow("Missing path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toHaveLength(5);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("network_interfaces_list_all handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [nicFixture] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_interfaces_list_all");
    if (!tool) {
      throw new Error("network_interfaces_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [nicFixture] });
  });

  test("create_or_update validates input and forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json(nicFixture));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_interfaces_create_or_update");
    if (!tool) {
      throw new Error("network_interfaces_create_or_update tool missing");
    }
    const invalid = await tool.handler({ subscriptionId: SUB, resourceGroupName: RG, networkInterfaceName: NIC });
    expect(invalid.isError).toBe(true);
    const ok = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkInterfaceName: NIC,
      body: { location: "westeurope" },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westeurope" });
  });

  test("delete handler reports success and HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 200 }) : json({ message: "not found" }, 404)
    );
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const ok = await server.callTool("network_interfaces_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkInterfaceName: NIC,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("accepted");
    const failure = await server.callTool("network_interfaces_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkInterfaceName: NIC,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(5);
  });
});
