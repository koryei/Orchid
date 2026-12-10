import { describe, expect, test } from "bun:test";
import {
  IpPoolClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type IpPool,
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

const SUBSCRIPTION = "20ff7fc3-e762-44dd-bd96-b71116dcdc23";
const RESOURCE_GROUP = "System.local";
const LOCATION = "local";
const POOL_NAME = "13ff1d24-17e5-4a95-a4b2-f3ec7ceaafb1";
const POOLS_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Fabric.Admin/fabricLocations/${LOCATION}/ipPools`;
const POOLS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/ipPools";

const POOL: IpPool = {
  id: `${POOLS_PATH}/${POOL_NAME}`,
  location: LOCATION,
  name: POOL_NAME,
  properties: {
    endIpAddress: "192.168.200.62",
    numberOfAllocatedIpAddresses: 3,
    numberOfIpAddresses: 62,
    numberOfIpAddressesInTransition: 0,
    startIpAddress: "192.168.200.1",
  },
  tags: {},
  type: "Microsoft.Fabric.Admin/fabricLocations/ipPools",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${POOLS_TEMPLATE}`,
      `GET ${POOLS_TEMPLATE}/{ipPool}`,
      `PUT ${POOLS_TEMPLATE}/{ipPool}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("IpPoolClient", () => {
  test("listIpPools targets the admin host with api-version and decodes JSON", async () => {
    const payload = { value: [POOL], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new IpPoolClient({ fetch, token: "secret-token" });
    const result = await client.listIpPools({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      location: LOCATION,
      filter: "startIpAddress eq '192.168.200.1'",
    });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(POOLS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2016-05-01");
    expect(url.searchParams.get("$filter")).toBe("startIpAddress eq '192.168.200.1'");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getIpPool fills every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(POOL));
    const client = createClient({ fetch });
    const result = await client.getIpPool({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      location: LOCATION,
      ipPool: POOL_NAME,
    });
    expect(result).toEqual(POOL);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${POOLS_PATH}/${POOL_NAME}`);
  });

  test("createOrUpdateIpPool sends the body and accepts a 202 response", async () => {
    const created: IpPool = { properties: { startIpAddress: "192.198.9.1", endIpAddress: "192.198.9.255" } };
    const { fetch, calls } = mockFetch(() => json(created, 202));
    const client = createClient({ fetch });
    const result = await client.createOrUpdateIpPool(
      {
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        location: LOCATION,
        ipPool: "myPool",
      },
      created
    );
    expect(result).toEqual(created);
    const call = calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(created);
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe(`${POOLS_PATH}/myPool`);
    expect(url.searchParams.get("api-version")).toBe("2016-05-01");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload = { value: [POOL] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new IpPoolClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.listIpPools({ subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, location: LOCATION })
    ).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new IpPoolClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing
      .getIpPool({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        location: LOCATION,
        ipPool: POOL_NAME,
      })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new IpPoolClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.getIpPool({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        location: LOCATION,
        ipPool: "../secrets",
      })
    ).rejects.toThrow("Unsafe path parameter: ipPool");

    const missing = new IpPoolClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      missing.getIpPool({ subscriptionId: "", resourceGroupName: RESOURCE_GROUP, location: LOCATION, ipPool: POOL_NAME })
    ).rejects.toThrow("Missing path parameter: subscriptionId");

    const malformed = new IpPoolClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(
      malformed.listIpPools({ subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, location: LOCATION })
    ).rejects.toThrow("Malformed JSON response");

    expect(() => new IpPoolClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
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
    expect(MCP_TOOLS).toHaveLength(3);
  });

  test("ip_pools_list handler executes the SDK call", async () => {
    const payload = { value: [POOL] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new IpPoolClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "ip_pools_list");
    if (!tool) {
      throw new Error("ip_pools_list tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      location: LOCATION,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("ip_pools_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new IpPoolClient({ fetch }));
    const invalid = await server.callTool("ip_pools_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      location: LOCATION,
      ipPool: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("ip_pools_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      location: LOCATION,
      ipPool: POOL_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("ip_pools_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(POOL));
    const server = createMcpServer(new IpPoolClient({ fetch }));
    const result = await server.callTool("ip_pools_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      location: LOCATION,
      ipPool: POOL_NAME,
      body: { properties: { startIpAddress: "192.168.200.1" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { startIpAddress: "192.168.200.1" } });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
