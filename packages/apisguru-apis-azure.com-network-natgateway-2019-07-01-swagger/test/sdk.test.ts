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

const NAT_GATEWAY = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/natGateways/gw1",
  location: "westus",
  name: "gw1",
  properties: { idleTimeoutInMinutes: 5, provisioningState: "Succeeded" },
  sku: { name: "Standard" },
  type: "Microsoft.Network/natGateways",
};

const GATEWAY_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/natGateways/{natGatewayName}";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/natGateways",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/natGateways",
      `DELETE ${GATEWAY_PATH}`,
      `GET ${GATEWAY_PATH}`,
      `PATCH ${GATEWAY_PATH}`,
      `PUT ${GATEWAY_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("natGatewaysListAll hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [NAT_GATEWAY] }));
    const client = new OrchidClient({ fetch, accessToken: "token" });
    const result = await client.natGatewaysListAll({ subscriptionId: "subid" });
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/natGateways");
    expect(url.searchParams.get("api-version")).toBe("2019-07-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token");
  });

  test("natGatewaysList encodes the resource group and honours a custom api version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.natGatewaysList({
      subscriptionId: "subid",
      resourceGroupName: "rg 1",
      apiVersion: "2020-01-01",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg%201/providers/Microsoft.Network/natGateways"
    );
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("natGatewaysGet forwards $expand", async () => {
    const { fetch, calls } = mockFetch(() => json(NAT_GATEWAY));
    const client = new OrchidClient({ fetch });
    const gateway = await client.natGatewaysGet({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      natGatewayName: "gw1",
      expand: "subnets",
    });
    expect(gateway.name).toBe("gw1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/natGateways/gw1"
    );
    expect(url.searchParams.get("$expand")).toBe("subnets");
  });

  test("natGatewaysCreateOrUpdate sends a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json(NAT_GATEWAY, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.natGatewaysCreateOrUpdate(
      { subscriptionId: "subid", resourceGroupName: "rg1", natGatewayName: "gw1" },
      { location: "westus", sku: { name: "Standard" } }
    );
    expect(created.id).toBe(NAT_GATEWAY.id);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      sku: { name: "Standard" },
    });
  });

  test("natGatewaysUpdateTags sends a PATCH body and returns the gateway", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...NAT_GATEWAY, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const updated = await client.natGatewaysUpdateTags(
      { subscriptionId: "subid", resourceGroupName: "rg1", natGatewayName: "gw1" },
      { tags: { tag1: "value1" } }
    );
    expect(updated.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("natGatewaysDelete resolves on 204 with an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.natGatewaysDelete({
        subscriptionId: "subid",
        resourceGroupName: "rg1",
        natGatewayName: "gw1",
      })
    ).resolves.toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(NAT_GATEWAY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const gateway = await client.natGatewaysGet({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      natGatewayName: "gw1",
    });
    expect(gateway.name).toBe("gw1");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .natGatewaysList({ subscriptionId: "subid", resourceGroupName: "rg1" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.natGatewaysListAll({ subscriptionId: "subid" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.natGatewaysListAll({ subscriptionId: "subid" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and non-http base URLs", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.natGatewaysList({ subscriptionId: "", resourceGroupName: "rg1" })
    ).rejects.toThrow("Missing path parameter: subscriptionId");
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/subscriptions/subid")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    expect(keys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("nat_gateways_list_all handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [NAT_GATEWAY] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "nat_gateways_list_all");
    if (!tool) {
      throw new Error("nat_gateways_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
  });

  test("nat_gateways_delete handler reports success for an empty 204", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("nat_gateways_delete", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      natGatewayName: "gw1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("OK");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("nat_gateways_get", { subscriptionId: "subid" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("nat_gateways_get", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      natGatewayName: "gw1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
