import { describe, expect, test } from "bun:test";
import {
  StoragePoolClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type StoragePool,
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
const STORAGE_SUB_SYSTEM = "S-Cluster.azurestack.local";
const POOL_NAME = "SU1_Pool";
const POOLS_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Fabric.Admin/fabricLocations/${LOCATION}/storageSubSystems/${STORAGE_SUB_SYSTEM}/storagePools`;
const POOLS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/storageSubSystems/{storageSubSystem}/storagePools";

const POOL: StoragePool = {
  id: `${POOLS_PATH}/${POOL_NAME}`,
  location: LOCATION,
  name: POOL_NAME,
  properties: { sizeGB: 5646 },
  tags: {},
  type: "Microsoft.Fabric.Admin/fabricLocations/storageSubSystems/storagePools",
};

const SCOPE = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: RESOURCE_GROUP,
  location: LOCATION,
  storageSubSystem: STORAGE_SUB_SYSTEM,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${POOLS_TEMPLATE}`,
      `GET ${POOLS_TEMPLATE}/{storagePool}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("StoragePoolClient", () => {
  test("listStoragePools targets the admin host with api-version and decodes JSON", async () => {
    const payload = { value: [POOL], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new StoragePoolClient({ fetch, token: "secret-token" });
    const result = await client.listStoragePools({ ...SCOPE, filter: "name eq 'SU1_Pool'" });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(POOLS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2016-05-01");
    expect(url.searchParams.get("$filter")).toBe("name eq 'SU1_Pool'");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getStoragePool fills every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(POOL));
    const client = createClient({ fetch });
    const result = await client.getStoragePool({ ...SCOPE, storagePool: POOL_NAME });
    expect(result).toEqual(POOL);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${POOLS_PATH}/${POOL_NAME}`);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload = { value: [POOL] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new StoragePoolClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listStoragePools(SCOPE)).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new StoragePoolClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing
      .getStoragePool({ ...SCOPE, storagePool: POOL_NAME })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new StoragePoolClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getStoragePool({ ...SCOPE, storagePool: "../secrets" })).rejects.toThrow(
      "Unsafe path parameter: storagePool"
    );

    const missing = new StoragePoolClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(missing.getStoragePool({ ...SCOPE, subscriptionId: "", storagePool: POOL_NAME })).rejects.toThrow(
      "Missing path parameter: subscriptionId"
    );

    const malformed = new StoragePoolClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listStoragePools(SCOPE)).rejects.toThrow("Malformed JSON response");

    expect(() => new StoragePoolClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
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

  test("storage_pools_list handler executes the SDK call", async () => {
    const payload = { value: [POOL] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new StoragePoolClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "storage_pools_list");
    if (!tool) {
      throw new Error("storage_pools_list tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("storage_pools_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new StoragePoolClient({ fetch }));
    const invalid = await server.callTool("storage_pools_get", { ...SCOPE, storagePool: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("storage_pools_get", { ...SCOPE, storagePool: POOL_NAME });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
