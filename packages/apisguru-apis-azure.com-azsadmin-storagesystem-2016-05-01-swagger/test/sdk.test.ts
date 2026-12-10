import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  StorageSystemClient,
  createClient,
  type FetchLike,
  type StorageSystem,
} from "../src/client";
import { MCP_TOOLS, STORAGE_SYSTEM_SCHEMA, createMcpServer, createMcpTools } from "../src/mcp";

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
const STORAGE_SYSTEM = "S-Cluster.azurestack.local";
const LIST_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Fabric.Admin/fabricLocations/${LOCATION}/storageSubSystems`;
const LIST_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/storageSubSystems";

const STORAGE: StorageSystem = {
  id: `${LIST_PATH}/${STORAGE_SYSTEM}`,
  location: LOCATION,
  name: STORAGE_SYSTEM,
  properties: { totalCapacityGB: 2540 },
  tags: {},
  type: "Microsoft.Fabric.Admin/fabricLocations/storageSubSystems",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${LIST_TEMPLATE}`,
      `GET ${LIST_TEMPLATE}/{storageSubSystem}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("StorageSystemClient", () => {
  test("listStorageSubSystems targets the admin host with api-version and decodes JSON", async () => {
    const payload = { value: [STORAGE], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new StorageSystemClient({ fetch, token: "secret-token" });
    const result = await client.listStorageSubSystems({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      location: LOCATION,
      filter: "name eq 'S-Cluster.azurestack.local'",
    });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(LIST_PATH);
    expect(url.searchParams.get("api-version")).toBe("2016-05-01");
    expect(url.searchParams.get("$filter")).toBe("name eq 'S-Cluster.azurestack.local'");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getStorageSubSystem fills every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(STORAGE));
    const client = createClient({ fetch });
    const result = await client.getStorageSubSystem({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      location: LOCATION,
      storageSubSystem: STORAGE_SYSTEM,
    });
    expect(result).toEqual(STORAGE);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${LIST_PATH}/${STORAGE_SYSTEM}`);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload = { value: [STORAGE] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new StorageSystemClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.listStorageSubSystems({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        location: LOCATION,
      })
    ).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new StorageSystemClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing
      .getStorageSubSystem({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        location: LOCATION,
        storageSubSystem: STORAGE_SYSTEM,
      })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, missing parameters, malformed JSON and bad protocols", async () => {
    const traversal = new StorageSystemClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.getStorageSubSystem({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        location: LOCATION,
        storageSubSystem: "../secrets",
      })
    ).rejects.toThrow("Unsafe path parameter: storageSubSystem");

    const missing = new StorageSystemClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      missing.getStorageSubSystem({
        subscriptionId: "",
        resourceGroupName: RESOURCE_GROUP,
        location: LOCATION,
        storageSubSystem: STORAGE_SYSTEM,
      })
    ).rejects.toThrow("Missing path parameter: subscriptionId");

    const malformed = new StorageSystemClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(
      malformed.listStorageSubSystems({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        location: LOCATION,
      })
    ).rejects.toThrow("Malformed JSON response");

    expect(() => new StorageSystemClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection and aborts on the caller signal", async () => {
    const injected = new StorageSystemClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Injected": "value\r\nX-Evil: 1" },
    });
    await expect(
      injected.listStorageSubSystems({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        location: LOCATION,
      })
    ).rejects.toThrow("Invalid CRLF sequence in header value");

    const controller = new AbortController();
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
      });
    const client = new StorageSystemClient({ fetch: hanging, maxRetries: 0 });
    const promise = client.listStorageSubSystems(
      { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, location: LOCATION },
      { signal: controller.signal }
    );
    controller.abort();
    await expect(promise).rejects.toThrow("aborted");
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

  test("storage_systems_list handler executes the SDK call", async () => {
    const payload = { value: [STORAGE] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new StorageSystemClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "storage_systems_list");
    if (!tool) {
      throw new Error("storage_systems_list tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      location: LOCATION,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("storage_systems_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new StorageSystemClient({ fetch }));
    const invalid = await server.callTool("storage_systems_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      location: LOCATION,
      storageSubSystem: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("storage_systems_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      location: LOCATION,
      storageSubSystem: STORAGE_SYSTEM,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
    expect(server.listTools()).toHaveLength(2);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });

  test("StorageSystem schema accepts the documented example and rejects unknown fields", () => {
    expect(STORAGE_SYSTEM_SCHEMA.safeParse(STORAGE).success).toBe(true);
    expect(STORAGE_SYSTEM_SCHEMA.safeParse({ properties: { totalCapacityGB: 2540 } }).success).toBe(true);
    expect(STORAGE_SYSTEM_SCHEMA.safeParse({ bogus: true }).success).toBe(false);
    expect(STORAGE_SYSTEM_SCHEMA.safeParse({ properties: { totalCapacityGB: "not-a-number" } }).success).toBe(false);
  });
});
