import { describe, expect, test } from "bun:test";
import {
  ApiError,
  PublicIPAddressesClient,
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg-network";
const PUBLIC_IP_NAME = "pip-frontend";
const PUBLIC_IP_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/publicIPAddresses`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPAddresses`,
      `GET ${PUBLIC_IP_PATH.replace(SUBSCRIPTION, "{subscriptionId}").replace(RESOURCE_GROUP, "{resourceGroupName}")}`,
      `DELETE ${PUBLIC_IP_PATH.replace(SUBSCRIPTION, "{subscriptionId}").replace(RESOURCE_GROUP, "{resourceGroupName}")}/{publicIpAddressName}`,
      `GET ${PUBLIC_IP_PATH.replace(SUBSCRIPTION, "{subscriptionId}").replace(RESOURCE_GROUP, "{resourceGroupName}")}/{publicIpAddressName}`,
      `PUT ${PUBLIC_IP_PATH.replace(SUBSCRIPTION, "{subscriptionId}").replace(RESOURCE_GROUP, "{resourceGroupName}")}/{publicIpAddressName}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("PublicIPAddressesClient", () => {
  test("listAll targets the management host with api-version and decodes JSON", async () => {
    const payload = {
      value: [{ id: `${PUBLIC_IP_PATH}/${PUBLIC_IP_NAME}`, name: PUBLIC_IP_NAME }],
      nextLink: "next",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new PublicIPAddressesClient({ fetch, token: "secret-token" });
    const result = await client.listAll(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/publicIPAddresses`);
    expect(url.searchParams.get("api-version")).toBe("2017-03-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("list scopes to the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await expect(client.list(SUBSCRIPTION, RESOURCE_GROUP)).resolves.toEqual({ value: [] });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(PUBLIC_IP_PATH);
  });

  test("get passes the $expand query parameter", async () => {
    const address: PublicIPAddress = { name: PUBLIC_IP_NAME, properties: { ipAddress: "20.0.0.1" } };
    const { fetch, calls } = mockFetch(() => json(address));
    const client = createClient({ fetch });
    await expect(
      client.get(SUBSCRIPTION, RESOURCE_GROUP, PUBLIC_IP_NAME, { expand: "ipConfiguration" })
    ).resolves.toEqual(address);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${PUBLIC_IP_PATH}/${PUBLIC_IP_NAME}`);
    expect(url.searchParams.get("$expand")).toBe("ipConfiguration");
  });

  test("createOrUpdate sends a JSON body and returns the created address", async () => {
    const body: PublicIPAddress = {
      location: "westus",
      properties: { publicIPAllocationMethod: "Static", idleTimeoutInMinutes: 4 },
    };
    const created = { ...body, id: `${PUBLIC_IP_PATH}/${PUBLIC_IP_NAME}` };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = createClient({ fetch });
    await expect(client.createOrUpdate(SUBSCRIPTION, RESOURCE_GROUP, PUBLIC_IP_NAME, body)).resolves.toEqual(
      created
    );
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("delete resolves without a body for 202 and 204 responses", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 202 }) : new Response(null, { status: 204 })
    );
    const client = createClient({ fetch });
    await expect(client.delete(SUBSCRIPTION, RESOURCE_GROUP, PUBLIC_IP_NAME)).resolves.toBeUndefined();
    await expect(client.delete(SUBSCRIPTION, RESOURCE_GROUP, PUBLIC_IP_NAME)).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${PUBLIC_IP_PATH}/${PUBLIC_IP_NAME}`);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload = { value: [{ name: PUBLIC_IP_NAME }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new PublicIPAddressesClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.list(SUBSCRIPTION, RESOURCE_GROUP)).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new PublicIPAddressesClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listAll(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and unsupported base URLs", async () => {
    const traversal = new PublicIPAddressesClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.get(SUBSCRIPTION, RESOURCE_GROUP, "../../secrets")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new PublicIPAddressesClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.get(SUBSCRIPTION, RESOURCE_GROUP, PUBLIC_IP_NAME)).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() => new PublicIPAddressesClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("public_ip_addresses_list_all handler executes the SDK call", async () => {
    const payload = { value: [{ name: PUBLIC_IP_NAME }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new PublicIPAddressesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "public_ip_addresses_list_all");
    if (!tool) {
      throw new Error("public_ip_addresses_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("public_ip_addresses_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new PublicIPAddressesClient({ fetch }));
    const invalid = await server.callTool("public_ip_addresses_get", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
      publicIpAddressName: PUBLIC_IP_NAME,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("public_ip_addresses_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      publicIpAddressName: PUBLIC_IP_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("public_ip_addresses_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: PUBLIC_IP_NAME }, 201));
    const server = createMcpServer(new PublicIPAddressesClient({ fetch }));
    const result = await server.callTool("public_ip_addresses_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      publicIpAddressName: PUBLIC_IP_NAME,
      body: { location: "westus", properties: { publicIPAllocationMethod: "Dynamic" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      properties: { publicIPAllocationMethod: "Dynamic" },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
