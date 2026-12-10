import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type PublicIpAddress,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

const SUBSCRIPTION_ID = "subid";
const RESOURCE_GROUP = "rg1";
const ADDRESS_NAME = "test-ip";
const LIST_ALL_PATH = `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Network/publicIPAddresses`;
const LIST_PATH = `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/publicIPAddresses`;
const ITEM_PATH = `${LIST_PATH}/${ADDRESS_NAME}`;

const IP_ADDRESS: PublicIpAddress = {
  id: ITEM_PATH,
  location: "westus",
  name: ADDRESS_NAME,
  type: "Microsoft.Network/publicIPAddresses",
  properties: {
    idleTimeoutInMinutes: 4,
    ipAddress: "40.85.154.247",
    provisioningState: "Succeeded",
    publicIPAddressVersion: "IPv4",
    publicIPAllocationMethod: "Dynamic",
  },
  tags: { env: "test" },
};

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

function empty(status: number, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation of the specification", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPAddresses",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}",
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "PublicIPAddresses_ListAll",
      "PublicIPAddresses_List",
      "PublicIPAddresses_Delete",
      "PublicIPAddresses_Get",
      "PublicIPAddresses_UpdateTags",
      "PublicIPAddresses_CreateOrUpdate",
    ]);
  });
});

describe("OrchidClient", () => {
  test("publicIPAddressesListAll expands the subscription path and api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [IP_ADDRESS], nextLink: "https://next" }));
    const client = new OrchidClient({ fetch });
    const result = await client.publicIPAddressesListAll({ subscriptionId: SUBSCRIPTION_ID });
    expect(result.value).toHaveLength(1);
    expect(result.value?.[0]?.properties?.ipAddress).toBe("40.85.154.247");
    expect(result.nextLink).toBe("https://next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(LIST_ALL_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-02-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("publicIPAddressesList scopes to the resource group and honours apiVersion", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, accessToken: "token-value" });
    await client.publicIPAddressesList({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      apiVersion: "2018-02-01-preview",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(LIST_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-02-01-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("publicIPAddressesGet forwards $expand and returns the resource", async () => {
    const { fetch, calls } = mockFetch(() => json(IP_ADDRESS));
    const client = new OrchidClient({ fetch });
    const resource = await client.publicIPAddressesGet({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      publicIpAddressName: ADDRESS_NAME,
      $expand: "ipConfigurations",
    });
    expect(resource.name).toBe(ADDRESS_NAME);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(ITEM_PATH);
    expect(url.searchParams.get("$expand")).toBe("ipConfigurations");
  });

  test("publicIPAddressesCreateOrUpdate sends the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(IP_ADDRESS, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.publicIPAddressesCreateOrUpdate({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      publicIpAddressName: ADDRESS_NAME,
      parameters: IP_ADDRESS,
    });
    expect(created.id).toBe(ITEM_PATH);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(IP_ADDRESS as unknown as Record<string, unknown>);
  });

  test("publicIPAddressesUpdateTags patches tags", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...IP_ADDRESS, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const updated = await client.publicIPAddressesUpdateTags({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      publicIpAddressName: ADDRESS_NAME,
      parameters: { tags: { tag1: "value1" } },
    });
    expect(updated.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("publicIPAddressesDelete reports the long-running operation status", async () => {
    const { fetch, calls } = mockFetch(() =>
      empty(202, { "Retry-After": "5", "Azure-AsyncOperation": "https://poll.example.test/op/1" })
    );
    const client = new OrchidClient({ fetch });
    const status = await client.publicIPAddressesDelete({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      publicIpAddressName: ADDRESS_NAME,
    });
    expect(status.status).toBe(202);
    expect(status.retryAfterMs).toBe(5000);
    expect(status.azureAsyncOperation).toBe("https://poll.example.test/op/1");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [IP_ADDRESS] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.publicIPAddressesList({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
    });
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .publicIPAddressesListAll({ subscriptionId: SUBSCRIPTION_ID })
      .catch((err: unknown) => err);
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
    await expect(
      client.publicIPAddressesList({ subscriptionId: SUBSCRIPTION_ID, resourceGroupName: RESOURCE_GROUP })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.publicIPAddressesListAll({ subscriptionId: SUBSCRIPTION_ID })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects path traversal and empty path parameters", async () => {
    const client = new OrchidClient();
    await expect(client.publicIPAddressesListAll({ subscriptionId: "../other" })).rejects.toThrow(
      "Invalid path parameter subscriptionId"
    );
    await expect(
      client.publicIPAddressesGet({
        subscriptionId: SUBSCRIPTION_ID,
        resourceGroupName: RESOURCE_GROUP,
        publicIpAddressName: "..",
      })
    ).rejects.toThrow("Invalid path parameter publicIpAddressName");
    await expect(
      client.publicIPAddressesList({ subscriptionId: SUBSCRIPTION_ID, resourceGroupName: "" })
    ).rejects.toThrow("Invalid path parameter resourceGroupName");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/publicIPAddresses")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, maxRetries: 0, headers: { "X-Trace": "a\r\nX-Evil: 1" } });
    await expect(client.publicIPAddressesListAll({ subscriptionId: SUBSCRIPTION_ID })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.publicIPAddressesListAll({ subscriptionId: SUBSCRIPTION_ID, signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const mcpKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
    expect(MCP_TOOLS.map((tool) => tool.operationId).sort()).toEqual(
      SDK_ENDPOINTS.map((endpoint) => endpoint.operationId).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("public_ip_addresses_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(IP_ADDRESS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "public_ip_addresses_get");
    if (!tool) {
      throw new Error("public_ip_addresses_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      publicIpAddressName: ADDRESS_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(IP_ADDRESS as unknown as Record<string, unknown>);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ITEM_PATH);
  });

  test("public_ip_addresses_create_or_update forwards the validated body", async () => {
    const { fetch, calls } = mockFetch(() => json(IP_ADDRESS));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("public_ip_addresses_create_or_update", {
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      publicIpAddressName: ADDRESS_NAME,
      parameters: { location: "westus", properties: { publicIPAllocationMethod: "Static" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      properties: { publicIPAllocationMethod: "Static" },
    });
  });

  test("public_ip_addresses_delete returns the long-running operation status", async () => {
    const { fetch } = mockFetch(() => empty(204));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "public_ip_addresses_delete");
    if (!tool) {
      throw new Error("public_ip_addresses_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      publicIpAddressName: ADDRESS_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ status: 204 });
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("public_ip_addresses_list", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("public_ip_addresses_list", {
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
