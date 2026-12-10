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
const IP_PATH = `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/publicIPAddresses/${IP_NAME}`;

const IP_ADDRESS: PublicIPAddress = {
  id: IP_PATH,
  location: "westus",
  name: IP_NAME,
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
  test("publicIPAddressesListAll hits the subscription scope with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [IP_ADDRESS], nextLink: "https://next" }));
    const client = new OrchidClient({ fetch });
    const result = await client.publicIPAddressesListAll({ subscriptionId: SUBSCRIPTION_ID });
    expect(result.value).toHaveLength(1);
    expect(result.nextLink).toBe("https://next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Network/publicIPAddresses`);
    expect(url.searchParams.get("api-version")).toBe("2017-09-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("publicIPAddressesList expands the resource group path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, accessToken: "token-value" });
    await client.publicIPAddressesList({ subscriptionId: SUBSCRIPTION_ID, resourceGroupName: RESOURCE_GROUP });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/publicIPAddresses`
    );
    expect(url.searchParams.get("api-version")).toBe("2017-09-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("publicIPAddressesGet sends $expand when provided", async () => {
    const { fetch, calls } = mockFetch(() => json(IP_ADDRESS));
    const client = new OrchidClient({ fetch });
    const result = await client.publicIPAddressesGet({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      publicIpAddressName: IP_NAME,
      $expand: "ipConfiguration",
    });
    expect(result.name).toBe(IP_NAME);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(IP_PATH);
    expect(url.searchParams.get("$expand")).toBe("ipConfiguration");
  });

  test("publicIPAddressesGet omits $expand when absent", async () => {
    const { fetch, calls } = mockFetch(() => json(IP_ADDRESS));
    const client = new OrchidClient({ fetch });
    await client.publicIPAddressesGet({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      publicIpAddressName: IP_NAME,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.has("$expand")).toBe(false);
  });

  test("publicIPAddressesCreateOrUpdate PUTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(IP_ADDRESS, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.publicIPAddressesCreateOrUpdate({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      publicIpAddressName: IP_NAME,
      body: { location: "westus", properties: { publicIPAllocationMethod: "Static" } },
    });
    expect(result.name).toBe(IP_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      properties: { publicIPAllocationMethod: "Static" },
    });
  });

  test("publicIPAddressesUpdateTags PATCHes tags", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...IP_ADDRESS, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.publicIPAddressesUpdateTags({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      publicIpAddressName: IP_NAME,
      body: { tags: { tag1: "value1" } },
    });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("publicIPAddressesDelete resolves on 200 and 204", async () => {
    const ok = mockFetch(() => new Response(null, { status: 200 }));
    await expect(
      new OrchidClient({ fetch: ok.fetch }).publicIPAddressesDelete({
        subscriptionId: SUBSCRIPTION_ID,
        resourceGroupName: RESOURCE_GROUP,
        publicIpAddressName: IP_NAME,
      })
    ).resolves.toBeUndefined();
    expect(ok.calls[0]?.method).toBe("DELETE");

    const empty = mockFetch(() => new Response(null, { status: 204 }));
    await expect(
      new OrchidClient({ fetch: empty.fetch }).publicIPAddressesDelete({
        subscriptionId: SUBSCRIPTION_ID,
        resourceGroupName: RESOURCE_GROUP,
        publicIpAddressName: IP_NAME,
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
    await expect(client.publicIPAddressesListAll({ subscriptionId: SUBSCRIPTION_ID })).rejects.toThrow(
      "HTTP 401"
    );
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
      client.publicIPAddressesGet({
        subscriptionId: SUBSCRIPTION_ID,
        resourceGroupName: "rg/../other",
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
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPAddresses",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("public_ip_addresses_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [IP_ADDRESS] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "public_ip_addresses_list");
    if (!tool) {
      throw new Error("public_ip_addresses_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION_ID, resourceGroupName: RESOURCE_GROUP });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [IP_ADDRESS] });
  });

  test("public_ip_addresses_create_or_update handler forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json(IP_ADDRESS, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("public_ip_addresses_create_or_update", {
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      publicIpAddressName: IP_NAME,
      body: { location: "eastus" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "eastus" });
  });

  test("public_ip_addresses_delete handler reports 204 No Content", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("public_ip_addresses_delete", {
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      publicIpAddressName: IP_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("204 No Content");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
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
      new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
