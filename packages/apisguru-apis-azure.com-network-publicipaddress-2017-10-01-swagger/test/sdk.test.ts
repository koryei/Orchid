import { describe, expect, test } from "bun:test";
import {
  ApiError,
  AzClient,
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
const COLLECTION_PATH = `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/publicIPAddresses`;
const RESOURCE_PATH = `${COLLECTION_PATH}/${IP_NAME}`;
const ALL_PATH = `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Network/publicIPAddresses`;
const RESOURCE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}";

const IP_ADDRESS: PublicIPAddress = {
  id: RESOURCE_PATH,
  location: "westus",
  name: "testDNS-ip",
  type: "Microsoft.Network/publicIPAddresses",
  properties: {
    idleTimeoutInMinutes: 4,
    provisioningState: "Succeeded",
    publicIPAddressVersion: "IPv4",
    publicIPAllocationMethod: "Dynamic",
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPAddresses",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses",
      `DELETE ${RESOURCE_TEMPLATE}`,
      `GET ${RESOURCE_TEMPLATE}`,
      `PATCH ${RESOURCE_TEMPLATE}`,
      `PUT ${RESOURCE_TEMPLATE}`,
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

describe("AzClient", () => {
  test("publicIPAddressesListAll expands the subscription and api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [IP_ADDRESS], nextLink: "https://next" }));
    const client = new AzClient({ fetch });
    const result = await client.publicIPAddressesListAll({ subscriptionId: SUBSCRIPTION_ID });
    expect(result.value).toHaveLength(1);
    expect(result.nextLink).toBe("https://next");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(ALL_PATH);
    expect(url.searchParams.get("api-version")).toBe("2017-10-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("publicIPAddressesList targets the resource group collection", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [IP_ADDRESS] }));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.publicIPAddressesList({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      apiVersion: "2017-10-01-preview",
    });
    expect(result.value?.[0]?.location).toBe("westus");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(COLLECTION_PATH);
    expect(url.searchParams.get("api-version")).toBe("2017-10-01-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("publicIPAddressesGet sends $expand when provided", async () => {
    const { fetch, calls } = mockFetch(() => json(IP_ADDRESS));
    const client = new AzClient({ fetch });
    const result = await client.publicIPAddressesGet({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      publicIpAddressName: IP_NAME,
      $expand: "ipConfiguration",
    });
    expect(result.properties?.publicIPAllocationMethod).toBe("Dynamic");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(RESOURCE_PATH);
    expect(url.searchParams.get("$expand")).toBe("ipConfiguration");
  });

  test("publicIPAddressesCreateOrUpdate PUTs the body", async () => {
    const { fetch, calls } = mockFetch(() => json(IP_ADDRESS, 201));
    const client = new AzClient({ fetch });
    const body: PublicIPAddress = { location: "eastus", sku: { name: "Standard" } };
    const result = await client.publicIPAddressesCreateOrUpdate({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      publicIpAddressName: IP_NAME,
      body,
    });
    expect(result.name).toBe("testDNS-ip");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(body);
  });

  test("publicIPAddressesUpdateTags PATCHes tags", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...IP_ADDRESS, tags: { tag1: "value1" } }));
    const client = new AzClient({ fetch });
    const result = await client.publicIPAddressesUpdateTags({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      publicIpAddressName: IP_NAME,
      body: { tags: { tag1: "value1" } },
    });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({ tags: { tag1: "value1" } });
  });

  test("publicIPAddressesDelete handles 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new AzClient({ fetch });
    await expect(
      client.publicIPAddressesDelete({
        subscriptionId: SUBSCRIPTION_ID,
        resourceGroupName: RESOURCE_GROUP,
        publicIpAddressName: IP_NAME,
      })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(RESOURCE_PATH);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ value: [IP_ADDRESS] })
    );
    const client = new AzClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.publicIPAddressesListAll({ subscriptionId: SUBSCRIPTION_ID });
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new AzClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .publicIPAddressesGet({
        subscriptionId: SUBSCRIPTION_ID,
        resourceGroupName: RESOURCE_GROUP,
        publicIpAddressName: IP_NAME,
      })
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
    const client = new AzClient({ fetch, maxRetries: 3 });
    await expect(
      client.publicIPAddressesListAll({ subscriptionId: SUBSCRIPTION_ID })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new AzClient({ fetch, maxRetries: 0 });
    await expect(
      client.publicIPAddressesListAll({ subscriptionId: SUBSCRIPTION_ID })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal attempts in path parameters", async () => {
    const client = new AzClient();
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
        publicIpAddressName: "..",
      })
    ).rejects.toThrow("Invalid path parameter publicIpAddressName");
  });

  test("rejects non-object request bodies", async () => {
    const client = new AzClient({ fetch: mockFetch(() => json(IP_ADDRESS)).fetch });
    await expect(
      client.publicIPAddressesCreateOrUpdate({
        subscriptionId: SUBSCRIPTION_ID,
        resourceGroupName: RESOURCE_GROUP,
        publicIpAddressName: IP_NAME,
        body: [] as unknown as PublicIPAddress,
      })
    ).rejects.toThrow("Request body must be a JSON object");
  });

  test("rejects non-http base URLs", () => {
    const client = new AzClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/publicIPAddresses")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new AzClient({
      fetch,
      maxRetries: 0,
      headers: { "X-Trace": "a\r\nX-Evil: 1" },
    });
    await expect(
      client.publicIPAddressesListAll({ subscriptionId: SUBSCRIPTION_ID })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new AzClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.publicIPAddressesListAll({
        subscriptionId: SUBSCRIPTION_ID,
        signal: controller.signal,
      })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPAddresses",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses",
      `DELETE ${RESOURCE_TEMPLATE}`,
      `GET ${RESOURCE_TEMPLATE}`,
      `PATCH ${RESOURCE_TEMPLATE}`,
      `PUT ${RESOURCE_TEMPLATE}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list handlers execute the SDK calls", async () => {
    const { fetch } = mockFetch(() => json({ value: [IP_ADDRESS] }));
    const tools = createMcpTools(new AzClient({ fetch }));
    const listAll = tools.find((entry) => entry.name === "public_ip_addresses_list_all");
    const list = tools.find((entry) => entry.name === "public_ip_addresses_list");
    if (!listAll || !list) {
      throw new Error("list tools missing");
    }
    const all = await listAll.handler({ subscriptionId: SUBSCRIPTION_ID });
    expect(all.isError).toBeUndefined();
    expect(JSON.parse(all.content[0]?.text ?? "{}")).toEqual({ value: [IP_ADDRESS] });
    const byGroup = await list.handler({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
    });
    expect(JSON.parse(byGroup.content[0]?.text ?? "{}")).toEqual({ value: [IP_ADDRESS] });
  });

  test("resource handlers execute get, patch, put and delete", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(IP_ADDRESS)
    );
    const server = createMcpServer(new AzClient({ fetch }));
    const base = {
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      publicIpAddressName: IP_NAME,
    };
    const got = await server.callTool("public_ip_addresses_get", { ...base, $expand: "x" });
    expect(got.isError).toBeUndefined();
    const patched = await server.callTool("public_ip_addresses_update_tags", {
      ...base,
      tags: { tag1: "value1" },
    });
    expect(patched.isError).toBeUndefined();
    const put = await server.callTool("public_ip_addresses_create_or_update", {
      ...base,
      location: "eastus",
      skuName: "Standard",
      properties: { publicIPAllocationMethod: "Static", idleTimeoutInMinutes: 10 },
    });
    expect(put.isError).toBeUndefined();
    const deleted = await server.callTool("public_ip_addresses_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("204 No Content");
    expect(calls.map((call) => call.method)).toEqual(["GET", "PATCH", "PUT", "DELETE"]);
    expect(JSON.parse(calls[2]?.body ?? "null")).toEqual({
      location: "eastus",
      sku: { name: "Standard" },
      properties: { publicIPAllocationMethod: "Static", idleTimeoutInMinutes: 10 },
    });
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new AzClient({ fetch }));
    const invalid = await server.callTool("public_ip_addresses_get", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
      publicIpAddressName: IP_NAME,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("public_ip_addresses_get", {
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      publicIpAddressName: IP_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new AzClient({ fetch: mockFetch(() => json({ value: [] })).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
