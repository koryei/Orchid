import { describe, expect, test } from "bun:test";
import {
  ApiError,
  LogicalSubnetClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type LogicalSubnet,
  type LogicalSubnetList,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

const SUBSCRIPTION = "20ff7fc3-e762-44dd-bd96-b71116dcdc23";
const RESOURCE_GROUP = "System.local";
const LOCATION = "local";
const LOGICAL_NETWORK = "00000000-2222-1111-9999-000000000001";
const LOGICAL_SUBNET = "de2b8680-ed17-4df9-a5f9-c05c090e8f4a";
const NESTED_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Fabric.Admin/fabricLocations/${LOCATION}/logicalNetworks/${LOGICAL_NETWORK}/logicalSubnets`;
const SUBNETS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/logicalNetworks/{logicalNetwork}/logicalSubnets";

const SUBNET: LogicalSubnet = {
  id: `${NESTED_PATH}/${LOGICAL_SUBNET}`,
  location: LOCATION,
  name: LOGICAL_SUBNET,
  properties: { ipPools: ["8b13b443-ed0e-462b-bf8e-415c69288fb5"], isPublic: false },
  tags: {},
  type: "Microsoft.Fabric.Admin/fabricLocations/logicalNetworks/logicalSubnets",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${SUBNETS_TEMPLATE}`,
      `GET ${SUBNETS_TEMPLATE}/{logicalSubnet}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("LogicalSubnetClient", () => {
  test("listLogicalSubnets targets the admin host with api-version and decodes JSON", async () => {
    const payload: LogicalSubnetList = { value: [SUBNET], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new LogicalSubnetClient({ fetch, token: "secret-token" });
    const result = await client.listLogicalSubnets({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      location: LOCATION,
      logicalNetwork: LOGICAL_NETWORK,
      filter: "properties/isPublic eq false",
    });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(NESTED_PATH);
    expect(url.searchParams.get("api-version")).toBe("2016-05-01");
    expect(url.searchParams.get("$filter")).toBe("properties/isPublic eq false");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getLogicalSubnet fills every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(SUBNET));
    const client = createClient({ fetch });
    const result = await client.getLogicalSubnet({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      location: LOCATION,
      logicalNetwork: LOGICAL_NETWORK,
      logicalSubnet: LOGICAL_SUBNET,
    });
    expect(result).toEqual(SUBNET);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${NESTED_PATH}/${LOGICAL_SUBNET}`);
    expect(url.searchParams.get("api-version")).toBe("2016-05-01");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload: LogicalSubnetList = { value: [SUBNET] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new LogicalSubnetClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.listLogicalSubnets({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        location: LOCATION,
        logicalNetwork: LOGICAL_NETWORK,
      })
    ).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new LogicalSubnetClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing
      .getLogicalSubnet({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        location: LOCATION,
        logicalNetwork: LOGICAL_NETWORK,
        logicalSubnet: LOGICAL_SUBNET,
      })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, missing parameters and malformed JSON", async () => {
    const traversal = new LogicalSubnetClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.getLogicalSubnet({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        location: LOCATION,
        logicalNetwork: LOGICAL_NETWORK,
        logicalSubnet: "../secrets",
      })
    ).rejects.toThrow("Unsafe path parameter: logicalSubnet");

    const missing = new LogicalSubnetClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      missing.listLogicalSubnets({
        subscriptionId: "",
        resourceGroupName: RESOURCE_GROUP,
        location: LOCATION,
        logicalNetwork: LOGICAL_NETWORK,
      })
    ).rejects.toThrow("Missing path parameter: subscriptionId");

    const malformed = new LogicalSubnetClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(
      malformed.listLogicalSubnets({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        location: LOCATION,
        logicalNetwork: LOGICAL_NETWORK,
      })
    ).rejects.toThrow("Malformed JSON response");

    expect(() => new LogicalSubnetClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });

  test("404 responses are not retried and preserve the parsed error body", async () => {
    const notFound = mockFetch(() => json({ message: "not found" }, 404));
    const client = new LogicalSubnetClient({ fetch: notFound.fetch, baseDelayMs: 1, maxRetries: 3 });
    const error = await client
      .getLogicalSubnet({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        location: LOCATION,
        logicalNetwork: LOGICAL_NETWORK,
        logicalSubnet: LOGICAL_SUBNET,
      })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ message: "not found" });
    }
    expect(notFound.calls).toHaveLength(1);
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
    expect(MCP_TOOLS).toHaveLength(2);
  });

  test("logical_subnets_list handler executes the SDK call", async () => {
    const payload: LogicalSubnetList = { value: [SUBNET] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new LogicalSubnetClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "logical_subnets_list");
    if (!tool) {
      throw new Error("logical_subnets_list tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      location: LOCATION,
      logicalNetwork: LOGICAL_NETWORK,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("logical_subnets_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new LogicalSubnetClient({ fetch }));
    const invalid = await server.callTool("logical_subnets_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      location: LOCATION,
      logicalNetwork: LOGICAL_NETWORK,
      logicalSubnet: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("logical_subnets_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      location: LOCATION,
      logicalNetwork: LOGICAL_NETWORK,
      logicalSubnet: LOGICAL_SUBNET,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
    expect(server.listTools()).toHaveLength(2);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });
});
