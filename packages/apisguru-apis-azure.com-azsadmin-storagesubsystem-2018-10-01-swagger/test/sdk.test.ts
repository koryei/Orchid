import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type StorageSubSystem,
  type StorageSubSystemList,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const LIST_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/scaleUnits/{scaleUnit}/storageSubSystems";

const LIST_PATH =
  "/subscriptions/sub-1/resourceGroups/System.local/providers/Microsoft.Fabric.Admin/fabricLocations/local/scaleUnits/S-Cluster/storageSubSystems";

const SUB_SYSTEM: StorageSubSystem = {
  id: `${LIST_PATH}/S-Cluster.azurestack.local`,
  location: "local",
  name: "S-Cluster.azurestack.local",
  properties: {
    healthStatus: "Healthy",
    operationalStatus: "OK",
    rebalanceStatus: "",
    remainingCapacityGB: 30451,
    totalCapacityGB: 30797,
  },
  tags: {},
  type: "Microsoft.Fabric.Admin/fabricLocations/scaleUnits/storageSubSystems",
};

const SUB_SYSTEM_LIST: StorageSubSystemList = { value: [SUB_SYSTEM] };

const PATH_PARAMS = {
  subscriptionId: "sub-1",
  resourceGroupName: "System.local",
  location: "local",
  scaleUnit: "S-Cluster",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([`GET ${LIST_TEMPLATE}`, `GET ${LIST_TEMPLATE}/{storageSubSystem}`]);
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).toEqual([
      "StorageSubSystems_List",
      "StorageSubSystems_Get",
    ]);
  });
});

describe("OrchidClient", () => {
  test("storageSubSystemsList hits the collection path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(SUB_SYSTEM_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.storageSubSystemsList(PATH_PARAMS);
    expect(result).toEqual(SUB_SYSTEM_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(LIST_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
    expect(url.searchParams.has("$filter")).toBe(false);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("storageSubSystemsGet appends the subsystem segment and encodes it", async () => {
    const { fetch, calls } = mockFetch(() => json(SUB_SYSTEM));
    const client = createClient({ fetch });
    const result = await client.storageSubSystemsGet({
      subscriptionId: "sub 1",
      resourceGroupName: "System.local",
      location: "local",
      scaleUnit: "S-Cluster",
      storageSubSystem: "S-Cluster/azurestack.local",
      apiVersion: "2018-10-01",
    });
    expect(result).toEqual(SUB_SYSTEM);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%201/resourceGroups/System.local/providers/Microsoft.Fabric.Admin/fabricLocations/local/scaleUnits/S-Cluster/storageSubSystems/S-Cluster%2Fazurestack.local"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
  });

  test("forwards the $filter query parameter on the list call", async () => {
    const { fetch, calls } = mockFetch(() => json(SUB_SYSTEM_LIST));
    const client = new OrchidClient({ fetch });
    await client.storageSubSystemsList({ ...PATH_PARAMS, filter: "healthStatus eq 'Healthy'" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("healthStatus eq 'Healthy'");
  });

  test("sends the bearer token when an access token is configured", async () => {
    const { fetch, calls } = mockFetch(() => json(SUB_SYSTEM_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.storageSubSystemsList(PATH_PARAMS);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SUB_SYSTEM_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.storageSubSystemsList(PATH_PARAMS)).resolves.toEqual(SUB_SYSTEM_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.storageSubSystemsList(PATH_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry a 404 and reports the response body", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "subsystem not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client
      .storageSubSystemsGet({ ...PATH_PARAMS, storageSubSystem: "missing" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ message: "subsystem not found" });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.storageSubSystemsList(PATH_PARAMS)).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/subscriptions/x/storageSubSystems")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      new OrchidClient().storageSubSystemsList({ ...PATH_PARAMS, subscriptionId: "" })
    ).toThrow("Missing required path parameter");
  });

  test("rejects CRLF sequences in configured header values", async () => {
    const { fetch } = mockFetch(() => json(SUB_SYSTEM_LIST));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    const error = await client.storageSubSystemsList(PATH_PARAMS).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).message).toBe("Invalid CRLF sequence in header value");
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
      client.storageSubSystemsList(PATH_PARAMS, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([`GET ${LIST_TEMPLATE}`, `GET ${LIST_TEMPLATE}/{storageSubSystem}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("storage_sub_systems_list handler executes the SDK call with $filter", async () => {
    const { fetch, calls } = mockFetch(() => json(SUB_SYSTEM_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "storage_sub_systems_list");
    if (!tool) {
      throw new Error("storage_sub_systems_list tool missing");
    }
    const result = await tool.handler({ ...PATH_PARAMS, filter: "healthStatus eq 'Healthy'" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SUB_SYSTEM_LIST));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$filter")).toBe(
      "healthStatus eq 'Healthy'"
    );
  });

  test("storage_sub_systems_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(SUB_SYSTEM));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("storage_sub_systems_get", {
      ...PATH_PARAMS,
      storageSubSystem: "S-Cluster.azurestack.local",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SUB_SYSTEM));
    expect(
      new URL(calls[0]?.url ?? "").pathname.endsWith(
        "/storageSubSystems/S-Cluster.azurestack.local"
      )
    ).toBe(true);
  });

  test("storage_sub_systems_list validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("storage_sub_systems_list", { subscriptionId: "sub-1" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("storage_sub_systems_list", PATH_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("callTool lists tools and rejects unknown names", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(SUB_SYSTEM_LIST)).fetch })
    );
    expect(server.listTools()).toHaveLength(2);
    expect(server.listTools().map((tool) => tool.name)).toEqual([
      "storage_sub_systems_list",
      "storage_sub_systems_get",
    ]);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });
});
