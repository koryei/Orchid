import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DEFAULT_API_VERSION,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type PublicIPAddress,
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
const COLLECTION_PATH = `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/publicIPAddresses`;
const ADDRESS_PATH = `${COLLECTION_PATH}/${ADDRESS_NAME}`;

const IP_ADDRESS: PublicIPAddress = {
  id: `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/publicIPAddresses/${ADDRESS_NAME}`,
  location: "westus",
  name: ADDRESS_NAME,
  type: "Microsoft.Network/publicIPAddresses",
  tags: { tag1: "value1" },
  properties: {
    idleTimeoutInMinutes: 4,
    publicIPAddressVersion: "IPv4",
    publicIPAllocationMethod: "Dynamic",
    provisioningState: "Succeeded",
  },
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

function empty(status: number): Response {
  return new Response(null, { status });
}

function endpointKey(entry: { method: string; path: string }): string {
  return `${entry.method} ${entry.path}`;
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map(endpointKey)).toEqual([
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
  test("listAll expands the subscription path and api-version query", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [IP_ADDRESS], nextLink: "https://next" }));
    const client = new OrchidClient({ fetch });
    const result = await client.listAll({ subscriptionId: SUBSCRIPTION_ID });
    expect(result.value).toHaveLength(1);
    expect(result.nextLink).toBe("https://next");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Network/publicIPAddresses`);
    expect(url.searchParams.get("api-version")).toBe(DEFAULT_API_VERSION);
    expect(calls[0]?.method).toBe("GET");
  });

  test("list scopes to the resource group and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.list({ subscriptionId: SUBSCRIPTION_ID, resourceGroupName: RESOURCE_GROUP });
    expect(result.value).toEqual([]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(COLLECTION_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-07-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("get passes $expand and honours a custom api version", async () => {
    const { fetch, calls } = mockFetch(() => json(IP_ADDRESS));
    const client = new OrchidClient({ fetch });
    const address = await client.get({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      publicIpAddressName: ADDRESS_NAME,
      apiVersion: "2019-01-01",
      $expand: "ipConfigurations",
    });
    expect(address.name).toBe(ADDRESS_NAME);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(ADDRESS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
    expect(url.searchParams.get("$expand")).toBe("ipConfigurations");
  });

  test("createOrUpdate PUTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(IP_ADDRESS, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdate({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      publicIpAddressName: ADDRESS_NAME,
      body: IP_ADDRESS,
    });
    expect(created.id).toBe(IP_ADDRESS.id);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(IP_ADDRESS);
  });

  test("updateTags PATCHes the tags object", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...IP_ADDRESS, tags: { tag2: "value2" } }));
    const client = new OrchidClient({ fetch });
    const updated = await client.updateTags({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      publicIpAddressName: ADDRESS_NAME,
      body: { tags: { tag2: "value2" } },
    });
    expect(updated.tags).toEqual({ tag2: "value2" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag2: "value2" } });
  });

  test("delete returns void for 200, 202 and 204 responses", async () => {
    for (const status of [200, 202, 204]) {
      const { fetch, calls } = mockFetch(() => empty(status));
      const client = new OrchidClient({ fetch, maxRetries: 0 });
      const result = await client.delete({
        subscriptionId: SUBSCRIPTION_ID,
        resourceGroupName: RESOURCE_GROUP,
        publicIpAddressName: ADDRESS_NAME,
      });
      expect(result).toBeUndefined();
      expect(calls[0]?.method).toBe("DELETE");
      expect(new URL(calls[0]?.url ?? "").pathname).toBe(ADDRESS_PATH);
    }
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [IP_ADDRESS] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.list({ subscriptionId: SUBSCRIPTION_ID, resourceGroupName: RESOURCE_GROUP });
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .get({ subscriptionId: SUBSCRIPTION_ID, resourceGroupName: RESOURCE_GROUP, publicIpAddressName: ADDRESS_NAME })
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
    await expect(client.listAll({ subscriptionId: SUBSCRIPTION_ID })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listAll({ subscriptionId: SUBSCRIPTION_ID })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects unexpected payload shapes", async () => {
    const { fetch } = mockFetch(() => json(["unexpected"]));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listAll({ subscriptionId: SUBSCRIPTION_ID })).rejects.toThrow(
      "Unexpected public IP address list payload"
    );
  });

  test("rejects path traversal attempts in path parameters", async () => {
    const client = new OrchidClient();
    await expect(client.listAll({ subscriptionId: "../other" })).rejects.toThrow(
      "Invalid path parameter subscriptionId"
    );
    await expect(client.listAll({ subscriptionId: "" })).rejects.toThrow(
      "Invalid path parameter subscriptionId"
    );
    await expect(
      client.list({ subscriptionId: SUBSCRIPTION_ID, resourceGroupName: "rg/../x" })
    ).rejects.toThrow("Invalid path parameter resourceGroupName");
  });

  test("rejects non-http base URLs and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/publicIPAddresses")).toThrow("Unsupported protocol");

    const { fetch } = mockFetch(() => json({ value: [] }));
    const injecting = new OrchidClient({ fetch, maxRetries: 0, headers: { "X-Trace": "a\r\nX-Evil: 1" } });
    await expect(injecting.listAll({ subscriptionId: SUBSCRIPTION_ID })).rejects.toThrow(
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
      client.listAll({ subscriptionId: SUBSCRIPTION_ID, signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map(endpointKey).sort()).toEqual(SDK_ENDPOINTS.map(endpointKey).sort());
    expect(MCP_TOOLS.map((tool) => tool.operationId).sort()).toEqual(
      SDK_ENDPOINTS.map((endpoint) => endpoint.operationId).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("every tool handler executes its SDK call against the mock server", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith(`/${ADDRESS_NAME}`) ? json(IP_ADDRESS) : json({ value: [IP_ADDRESS] })
    );
    const tools = createMcpTools(new OrchidClient({ fetch, maxRetries: 0 }));
    const input = {
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      publicIpAddressName: ADDRESS_NAME,
    };

    const byName = (name: string): (typeof tools)[number] => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        throw new Error(`missing tool ${name}`);
      }
      return tool;
    };

    const listAll = await byName("public_ip_addresses_list_all").handler({ subscriptionId: SUBSCRIPTION_ID });
    expect(listAll.isError).toBeUndefined();
    expect(JSON.parse(listAll.content[0]?.text ?? "{}").value).toHaveLength(1);

    const list = await byName("public_ip_addresses_list").handler({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
    });
    expect(list.isError).toBeUndefined();

    const get = await byName("public_ip_addresses_get").handler({ ...input, $expand: "ipConfigurations" });
    expect(JSON.parse(get.content[0]?.text ?? "{}").name).toBe(ADDRESS_NAME);

    const put = await byName("public_ip_addresses_create_or_update").handler({ ...input, body: IP_ADDRESS });
    expect(put.isError).toBeUndefined();

    const patch = await byName("public_ip_addresses_update_tags").handler({
      ...input,
      body: { tags: { tag2: "value2" } },
    });
    expect(patch.isError).toBeUndefined();

    const del = await byName("public_ip_addresses_delete").handler(input);
    expect(del.content[0]?.text).toBe("204 No Content");

    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "GET", "PUT", "PATCH", "DELETE"]);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("public_ip_addresses_list_all", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("public_ip_addresses_list_all", { subscriptionId: SUBSCRIPTION_ID });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toContain("publicipaddress");
  });
});
