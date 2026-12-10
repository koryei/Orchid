import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type BastionHost,
  type BastionHostListResult,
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

const HOST: BastionHost = {
  etag: "w/\\00000000-0000-0000-0000-000000000000\\",
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/bastionHosts/bastionhosttenant",
  location: "West US",
  name: "bastionhosttenant",
  properties: {
    dnsName: "bst-9d89d361-100e-4c01-b92d-466548c476dc.bastion.azure.com",
    ipConfigurations: [
      {
        id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/bastionHosts/bastionhosttenant/bastionHostIpConfigurations/bastionHostIpConfiguration",
        name: "bastionHostIpConfiguration",
        properties: {
          privateIPAllocationMethod: "Dynamic",
          provisioningState: "Succeeded",
          publicIPAddress: {
            id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/publicIPAddresses/pipName",
          },
          subnet: {
            id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/vnet2/subnets/BastionHostSubnet",
          },
        },
      },
    ],
    provisioningState: "Succeeded",
  },
  type: "Microsoft.Network/bastionHosts",
};

const HOST_LIST: BastionHostListResult = { value: [HOST] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/bastionHosts",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/bastionHosts",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/bastionHosts/{bastionHostName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/bastionHosts/{bastionHostName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/bastionHosts/{bastionHostName}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("bastionHostsList hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(HOST_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.bastionHostsList({ subscriptionId: "subid" });
    expect(result).toEqual(HOST_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/bastionHosts");
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("bastionHostsListByResourceGroup interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(HOST_LIST));
    const client = createClient({ fetch });
    const result = await client.bastionHostsListByResourceGroup({
      subscriptionId: "sub id",
      resourceGroupName: "rg 1",
    });
    expect(result).toEqual(HOST_LIST);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%201/providers/Microsoft.Network/bastionHosts"
    );
  });

  test("bastionHostsGet uses GET on the host path and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(HOST));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.bastionHostsGet({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      bastionHostName: "bastionhosttenant",
    });
    expect(result).toEqual(HOST);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/bastionHosts/bastionhosttenant"
    );
  });

  test("bastionHostsCreateOrUpdate issues PUT with the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(HOST, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.bastionHostsCreateOrUpdate({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      bastionHostName: "bastionhosttenant",
      body: HOST,
    });
    expect(result.properties?.provisioningState).toBe("Succeeded");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(JSON.parse(JSON.stringify(HOST)));
  });

  test("bastionHostsDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.bastionHostsDelete({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      bastionHostName: "bastionhosttenant",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(HOST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.bastionHostsGet({ subscriptionId: "s", resourceGroupName: "rg", bastionHostName: "b" })
    ).resolves.toEqual(HOST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.bastionHostsList({ subscriptionId: "s" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.bastionHostsList({ subscriptionId: "s" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.bastionHostsList({ subscriptionId: "s" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters, unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x/providers/Microsoft.Network/bastionHosts")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json(HOST_LIST));
    const plain = new OrchidClient({ fetch });
    expect(() => plain.bastionHostsList({ subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const injected = new OrchidClient({ fetch, accessToken: "bad\r\nX-Evil: 1" });
    await expect(injected.bastionHostsList({ subscriptionId: "s" })).rejects.toThrow(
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
      client.bastionHostsList({ subscriptionId: "s" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(5);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/bastionHosts");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/bastionHosts/{bastionHostName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("bastion_hosts_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(HOST_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "bastion_hosts_list");
    if (!tool) {
      throw new Error("bastion_hosts_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(HOST_LIST));
  });

  test("bastion_hosts_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("bastion_hosts_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("bastion_hosts_get", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      bastionHostName: "b",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("bastion_hosts_create_or_update returns serialized data and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(HOST, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("bastion_hosts_create_or_update", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      bastionHostName: "bastionhosttenant",
      body: { location: "West US" },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(HOST));
    expect(calls[0]?.method).toBe("PUT");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });

  test("bastion_hosts_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "bastion_hosts_delete");
    if (!tool) {
      throw new Error("bastion_hosts_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      bastionHostName: "bastionhosttenant",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
