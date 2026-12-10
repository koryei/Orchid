import { describe, expect, test } from "bun:test";
import {
  MacAddressPoolClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type MacAddressPool,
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
const POOL_NAME = "8197fd09-8a69-417e-a55c-10c2c61f5ee7";
const POOLS_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Fabric.Admin/fabricLocations/${LOCATION}/macAddressPools`;
const POOLS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/macAddressPools";

const POOL: MacAddressPool = {
  id: `${POOLS_PATH}/${POOL_NAME}`,
  location: LOCATION,
  name: POOL_NAME,
  properties: {
    endMacAddress: "00-1D-D8-F4-1F-FF",
    numberOfAllocatedMacAddresses: 5,
    numberOfAvailableMacAddresses: 3998715,
    startMacAddress: "00-1D-D8-B7-1C-00",
  },
  tags: {},
  type: "Microsoft.Fabric.Admin/fabricLocations/macAddressPools",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${POOLS_TEMPLATE}`,
      `GET ${POOLS_TEMPLATE}/{macAddressPool}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("MacAddressPoolClient", () => {
  test("listMacAddressPools targets the admin host with api-version and decodes JSON", async () => {
    const payload = { value: [POOL], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new MacAddressPoolClient({ fetch, token: "secret-token" });
    const result = await client.listMacAddressPools({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      location: LOCATION,
      filter: "startMacAddress eq '00-1D-D8-B7-1C-00'",
    });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(POOLS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2016-05-01");
    expect(url.searchParams.get("$filter")).toBe("startMacAddress eq '00-1D-D8-B7-1C-00'");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getMacAddressPool fills every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(POOL));
    const client = createClient({ fetch });
    const result = await client.getMacAddressPool({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      location: LOCATION,
      macAddressPool: POOL_NAME,
    });
    expect(result).toEqual(POOL);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${POOLS_PATH}/${POOL_NAME}`);
    expect(url.searchParams.get("api-version")).toBe("2016-05-01");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload = { value: [POOL] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new MacAddressPoolClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.listMacAddressPools({ subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, location: LOCATION })
    ).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new MacAddressPoolClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing
      .getMacAddressPool({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        location: LOCATION,
        macAddressPool: POOL_NAME,
      })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and unsupported base URLs", async () => {
    const traversal = new MacAddressPoolClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.getMacAddressPool({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        location: LOCATION,
        macAddressPool: "../secrets",
      })
    ).rejects.toThrow("Unsafe path parameter: macAddressPool");

    const missing = new MacAddressPoolClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      missing.getMacAddressPool({
        subscriptionId: "",
        resourceGroupName: RESOURCE_GROUP,
        location: LOCATION,
        macAddressPool: POOL_NAME,
      })
    ).rejects.toThrow("Missing path parameter: subscriptionId");

    const malformed = new MacAddressPoolClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(
      malformed.listMacAddressPools({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        location: LOCATION,
      })
    ).rejects.toThrow("Malformed JSON response");

    expect(() => new MacAddressPoolClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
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
    expect(MCP_TOOLS).toHaveLength(2);
  });

  test("mac_address_pools_list handler executes the SDK call", async () => {
    const payload = { value: [POOL] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new MacAddressPoolClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "mac_address_pools_list");
    if (!tool) {
      throw new Error("mac_address_pools_list tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      location: LOCATION,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("mac_address_pools_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new MacAddressPoolClient({ fetch }));
    const invalid = await server.callTool("mac_address_pools_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      location: LOCATION,
      macAddressPool: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("mac_address_pools_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      location: LOCATION,
      macAddressPool: POOL_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
