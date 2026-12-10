import { describe, expect, test } from "bun:test";
import {
  ApiError,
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
const IP_NAME = "test-ip";

const LIST_ALL_TEMPLATE = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPAddresses";
const LIST_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses";
const ITEM_TEMPLATE = `${LIST_TEMPLATE}/{publicIpAddressName}`;

const LIST_ALL_PATH = `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Network/publicIPAddresses`;
const LIST_PATH = `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/publicIPAddresses`;
const ITEM_PATH = `${LIST_PATH}/${IP_NAME}`;

const IP_ADDRESS: PublicIPAddress = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/publicIPAddresses/test-ip",
  location: "westus",
  name: "testDNS-ip",
  tags: { tag1: "value1" },
  type: "Microsoft.Network/publicIPAddresses",
  etag: 'W/"1"',
  properties: {
    idleTimeoutInMinutes: 4,
    ipAddress: "40.85.154.247",
    ipTags: [{ ipTagType: "FirstPartyUsage", tag: "SQL" }],
    provisioningState: "Succeeded",
    publicIPAddressVersion: "IPv4",
    publicIPAllocationMethod: "Dynamic",
  },
  sku: { name: "Basic" },
  zones: ["1"],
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
  test("covers all six OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${LIST_ALL_TEMPLATE}`,
      `GET ${LIST_TEMPLATE}`,
      `DELETE ${ITEM_TEMPLATE}`,
      `GET ${ITEM_TEMPLATE}`,
      `PATCH ${ITEM_TEMPLATE}`,
      `PUT ${ITEM_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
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
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.publicIPAddressesListAll({ subscriptionId: SUBSCRIPTION_ID });
    expect(result.value).toHaveLength(1);
    expect(result.value?.[0]?.properties?.ipAddress).toBe("40.85.154.247");
    expect(result.nextLink).toBe("https://next");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(LIST_ALL_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-01-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("publicIPAddressesList targets the resource group collection", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.publicIPAddressesList({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      apiVersion: "2018-01-01-preview",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(LIST_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-01-01-preview");
  });

  test("publicIPAddressesGet forwards the $expand query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(IP_ADDRESS));
    const client = new OrchidClient({ fetch });
    const result = await client.publicIPAddressesGet({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      publicIpAddressName: IP_NAME,
      $expand: "ipConfiguration",
    });
    expect(result.name).toBe("testDNS-ip");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(ITEM_PATH);
    expect(url.searchParams.get("$expand")).toBe("ipConfiguration");
  });

  test("publicIPAddressesCreateOrUpdate sends the JSON body with PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(IP_ADDRESS, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.publicIPAddressesCreateOrUpdate({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      publicIpAddressName: IP_NAME,
      body: { location: "eastus", properties: { publicIPAllocationMethod: "Static" } },
    });
    expect(result.sku?.name).toBe("Basic");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "eastus",
      properties: { publicIPAllocationMethod: "Static" },
    });
  });

  test("publicIPAddressesCreateOrUpdate polls a 202 long-running operation", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? empty(202, { "Azure-AsyncOperation": "/providers/Microsoft.Network/operations/op-1" })
        : json(IP_ADDRESS)
    );
    const client = new OrchidClient({ fetch, pollIntervalMs: 1 });
    const result = await client.publicIPAddressesCreateOrUpdate({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      publicIpAddressName: IP_NAME,
      body: { location: "eastus" },
    });
    expect(result.id).toContain(IP_NAME);
    expect(calls).toHaveLength(2);
    expect(calls[1]?.method).toBe("GET");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/providers/Microsoft.Network/operations/op-1");
  });

  test("publicIPAddressesUpdateTags patches tags", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...IP_ADDRESS, tags: { tag2: "value2" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.publicIPAddressesUpdateTags({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      publicIpAddressName: IP_NAME,
      body: { tags: { tag2: "value2" } },
    });
    expect(result.tags).toEqual({ tag2: "value2" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag2: "value2" } });
  });

  test("publicIPAddressesDelete resolves the long-running delete", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? empty(202, { Location: "/operations/delete-1" }) : empty(204)
    );
    const client = new OrchidClient({ fetch, pollIntervalMs: 1 });
    const outcome = await client.publicIPAddressesDelete({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      publicIpAddressName: IP_NAME,
    });
    expect(outcome.status).toBe(204);
    expect(calls).toHaveLength(2);
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/operations/delete-1");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [IP_ADDRESS] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.publicIPAddressesListAll({ subscriptionId: SUBSCRIPTION_ID });
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .publicIPAddressesList({ subscriptionId: SUBSCRIPTION_ID, resourceGroupName: RESOURCE_GROUP })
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
      client.publicIPAddressesGet({
        subscriptionId: SUBSCRIPTION_ID,
        resourceGroupName: RESOURCE_GROUP,
        publicIpAddressName: IP_NAME,
      })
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

  test("rejects path traversal attempts in path parameters", async () => {
    const client = new OrchidClient();
    await expect(
      client.publicIPAddressesList({ subscriptionId: "../other", resourceGroupName: RESOURCE_GROUP })
    ).rejects.toThrow("Invalid path parameter subscriptionId");
    await expect(
      client.publicIPAddressesGet({
        subscriptionId: SUBSCRIPTION_ID,
        resourceGroupName: "rg/1",
        publicIpAddressName: IP_NAME,
      })
    ).rejects.toThrow("Invalid path parameter resourceGroupName");
    await expect(
      client.publicIPAddressesDelete({
        subscriptionId: SUBSCRIPTION_ID,
        resourceGroupName: RESOURCE_GROUP,
        publicIpAddressName: "",
      })
    ).rejects.toThrow("Invalid path parameter publicIpAddressName");
  });

  test("rejects non-http base URLs and cross-origin operation URLs", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/publicIPAddresses")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() =>
      empty(202, { "Azure-AsyncOperation": "https://evil.test/operations/1" })
    );
    const sdk = new OrchidClient({ fetch, pollIntervalMs: 1 });
    await expect(
      sdk.publicIPAddressesCreateOrUpdate({
        subscriptionId: SUBSCRIPTION_ID,
        resourceGroupName: RESOURCE_GROUP,
        publicIpAddressName: IP_NAME,
        body: { location: "eastus" },
      })
    ).rejects.toThrow("URL origin mismatch (SSRF blocked)");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, maxRetries: 0, headers: { "X-Trace": "a\r\nX-Evil: 1" } });
    await expect(client.publicIPAddressesListAll({ subscriptionId: SUBSCRIPTION_ID })).rejects.toThrow(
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
      client.publicIPAddressesListAll({ subscriptionId: SUBSCRIPTION_ID, signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${LIST_ALL_TEMPLATE}`,
      `GET ${LIST_TEMPLATE}`,
      `GET ${ITEM_TEMPLATE}`,
      `PUT ${ITEM_TEMPLATE}`,
      `PATCH ${ITEM_TEMPLATE}`,
      `DELETE ${ITEM_TEMPLATE}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("each tool handler executes the matching SDK call", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") {
        return empty(200);
      }
      const isCollection = /\/publicIPAddresses$/.test(url.pathname);
      return json(isCollection ? { value: [] } : IP_ADDRESS);
    });
    const tools = createMcpTools(new OrchidClient({ fetch, pollIntervalMs: 1 }));
    const tool = (name: string) => {
      const found = tools.find((entry) => entry.name === name);
      if (!found) {
        throw new Error(`${name} tool missing`);
      }
      return found;
    };
    const scope = { subscriptionId: SUBSCRIPTION_ID, resourceGroupName: RESOURCE_GROUP };
    const item = { ...scope, publicIpAddressName: IP_NAME };

    const listAll = await tool("public_ip_addresses_list_all").handler({ subscriptionId: SUBSCRIPTION_ID });
    expect(listAll.isError).toBeUndefined();
    expect(JSON.parse(listAll.content[0]?.text ?? "{}")).toEqual({ value: [] });

    const list = await tool("public_ip_addresses_list").handler(scope);
    expect(JSON.parse(list.content[0]?.text ?? "{}")).toEqual({ value: [] });

    const get = await tool("public_ip_addresses_get").handler({ ...item, $expand: "ipConfiguration" });
    expect(JSON.parse(get.content[0]?.text ?? "{}").name).toBe("testDNS-ip");

    const created = await tool("public_ip_addresses_create_or_update").handler({
      ...item,
      body: { location: "eastus" },
    });
    expect(created.isError).toBeUndefined();

    const patched = await tool("public_ip_addresses_update_tags").handler({
      ...item,
      body: { tags: { tag1: "value1" } },
    });
    expect(patched.isError).toBeUndefined();

    const deleted = await tool("public_ip_addresses_delete").handler(item);
    expect(JSON.parse(deleted.content[0]?.text ?? "{}").status).toBe(200);

    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "GET", "PUT", "PATCH", "DELETE"]);
  });

  test("tool handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("public_ip_addresses_get", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
      publicIpAddressName: IP_NAME,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("public_ip_addresses_list_all", {
      subscriptionId: SUBSCRIPTION_ID,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
