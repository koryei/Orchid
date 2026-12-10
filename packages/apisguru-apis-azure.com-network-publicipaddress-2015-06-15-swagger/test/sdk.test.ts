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

const SUBSCRIPTION_ID = "00000000-0000-0000-0000-000000000000";
const RESOURCE_GROUP = "rg-web";
const ADDRESS_NAME = "web-ip";
const GROUP_PATH = `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/publicIPAddresses`;
const ADDRESS_PATH = `${GROUP_PATH}/${ADDRESS_NAME}`;

const IP_ADDRESS: PublicIPAddress = {
  id: ADDRESS_PATH,
  location: "westus",
  name: ADDRESS_NAME,
  type: "Microsoft.Network/publicIPAddresses",
  etag: "W/\"etag\"",
  tags: { env: "test" },
  properties: {
    publicIPAllocationMethod: "Static",
    ipAddress: "40.121.0.1",
    idleTimeoutInMinutes: 4,
    provisioningState: "Succeeded",
    resourceGuid: "00000000-1111-2222-3333-444444444444",
    dnsSettings: {
      domainNameLabel: "orchid",
      fqdn: "orchid.westus.cloudapp.azure.com",
      reverseFqdn: "orchid.westus.cloudapp.azure.com.",
    },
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPAddresses`,
      `GET ${GROUP_PATH.replace(`/subscriptions/${SUBSCRIPTION_ID}`, "/subscriptions/{subscriptionId}").replace(RESOURCE_GROUP, "{resourceGroupName}")}`,
      `DELETE ${ADDRESS_PATH.replace(`/subscriptions/${SUBSCRIPTION_ID}`, "/subscriptions/{subscriptionId}").replace(RESOURCE_GROUP, "{resourceGroupName}").replace(ADDRESS_NAME, "{publicIpAddressName}")}`,
      `GET ${ADDRESS_PATH.replace(`/subscriptions/${SUBSCRIPTION_ID}`, "/subscriptions/{subscriptionId}").replace(RESOURCE_GROUP, "{resourceGroupName}").replace(ADDRESS_NAME, "{publicIpAddressName}")}`,
      `PUT ${ADDRESS_PATH.replace(`/subscriptions/${SUBSCRIPTION_ID}`, "/subscriptions/{subscriptionId}").replace(RESOURCE_GROUP, "{resourceGroupName}").replace(ADDRESS_NAME, "{publicIpAddressName}")}`,
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "PublicIPAddresses_ListAll",
      "PublicIPAddresses_List",
      "PublicIPAddresses_Delete",
      "PublicIPAddresses_Get",
      "PublicIPAddresses_CreateOrUpdate",
    ]);
  });
});

describe("OrchidClient", () => {
  test("listAll hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [IP_ADDRESS], nextLink: "https://next" }));
    const client = new OrchidClient({ fetch });
    const result = await client.publicIPAddressesListAll({ subscriptionId: SUBSCRIPTION_ID });
    expect(result.value).toHaveLength(1);
    expect(result.value?.[0]?.properties?.ipAddress).toBe("40.121.0.1");
    expect(result.nextLink).toBe("https://next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Network/publicIPAddresses`);
    expect(url.searchParams.get("api-version")).toBe("2015-06-15");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("list expands the resource group path and honours a custom api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, accessToken: "token-value" });
    await client.publicIPAddressesList({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      apiVersion: "2015-06-15-preview",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(GROUP_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-06-15-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("get expands the address path and forwards $expand", async () => {
    const { fetch, calls } = mockFetch(() => json(IP_ADDRESS));
    const client = new OrchidClient({ fetch });
    const address = await client.publicIPAddressesGet({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      publicIpAddressName: ADDRESS_NAME,
      $expand: "ipConfiguration",
    });
    expect(address.name).toBe(ADDRESS_NAME);
    expect(address.properties?.publicIPAllocationMethod).toBe("Static");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(ADDRESS_PATH);
    expect(url.searchParams.get("$expand")).toBe("ipConfiguration");
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdate sends the JSON body with a PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(IP_ADDRESS, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.publicIPAddressesCreateOrUpdate({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      publicIpAddressName: ADDRESS_NAME,
      body: IP_ADDRESS,
    });
    expect(created.id).toBe(ADDRESS_PATH);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(IP_ADDRESS);
  });

  test("delete resolves for a 200 and for a 204 without content", async () => {
    const okFetch = mockFetch(() => empty(200));
    await expect(
      new OrchidClient({ fetch: okFetch.fetch }).publicIPAddressesDelete({
        subscriptionId: SUBSCRIPTION_ID,
        resourceGroupName: RESOURCE_GROUP,
        publicIpAddressName: ADDRESS_NAME,
      })
    ).resolves.toBeUndefined();
    expect(new URL(okFetch.calls[0]?.url ?? "").pathname).toBe(ADDRESS_PATH);
    expect(okFetch.calls[0]?.method).toBe("DELETE");

    const noContentFetch = mockFetch(() => empty(204));
    await expect(
      new OrchidClient({ fetch: noContentFetch.fetch }).publicIPAddressesDelete({
        subscriptionId: SUBSCRIPTION_ID,
        resourceGroupName: RESOURCE_GROUP,
        publicIpAddressName: ADDRESS_NAME,
      })
    ).resolves.toBeUndefined();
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
      client.publicIPAddressesGet({
        subscriptionId: SUBSCRIPTION_ID,
        resourceGroupName: RESOURCE_GROUP,
        publicIpAddressName: ADDRESS_NAME,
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
    await expect(client.publicIPAddressesListAll({ subscriptionId: "../other" })).rejects.toThrow(
      "Invalid path parameter subscriptionId"
    );
    await expect(
      client.publicIPAddressesList({ subscriptionId: SUBSCRIPTION_ID, resourceGroupName: "" })
    ).rejects.toThrow("Invalid path parameter resourceGroupName");
    await expect(
      client.publicIPAddressesGet({
        subscriptionId: SUBSCRIPTION_ID,
        resourceGroupName: RESOURCE_GROUP,
        publicIpAddressName: "..",
      })
    ).rejects.toThrow("Invalid path parameter publicIpAddressName");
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
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(SDK_ENDPOINTS.map((e) => e.operationId));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tools execute the SDK call and validate input", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [IP_ADDRESS] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const listAll = tools.find((entry) => entry.name === "public_ip_addresses_list_all");
    const list = tools.find((entry) => entry.name === "public_ip_addresses_list");
    if (!listAll || !list) {
      throw new Error("list tools missing");
    }
    const allResult = await listAll.handler({ subscriptionId: SUBSCRIPTION_ID });
    expect(allResult.isError).toBeUndefined();
    expect(JSON.parse(allResult.content[0]?.text ?? "{}")).toEqual({ value: [IP_ADDRESS] });

    const groupResult = await list.handler({ subscriptionId: SUBSCRIPTION_ID, resourceGroupName: RESOURCE_GROUP });
    expect(groupResult.isError).toBeUndefined();
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(GROUP_PATH);

    const invalid = await list.handler({ subscriptionId: SUBSCRIPTION_ID });
    expect(invalid.isError).toBe(true);
  });

  test("get, create_or_update and delete handlers reach the right endpoints", async () => {
    const responses: Response[] = [json(IP_ADDRESS), json(IP_ADDRESS, 200), empty(204)];
    const { fetch, calls } = mockFetch(() => responses.shift() ?? empty(204));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const base = {
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      publicIpAddressName: ADDRESS_NAME,
    };
    const got = await server.callTool("public_ip_addresses_get", { ...base, $expand: "dnsSettings" });
    expect(got.isError).toBeUndefined();
    const put = await server.callTool("public_ip_addresses_create_or_update", { ...base, body: IP_ADDRESS });
    expect(put.isError).toBeUndefined();
    const del = await server.callTool("public_ip_addresses_delete", base);
    expect(del.content[0]?.text).toBe("204 No Content");
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$expand")).toBe("dnsSettings");
  });

  test("reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("public_ip_addresses_list_all", { subscriptionId: SUBSCRIPTION_ID });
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
