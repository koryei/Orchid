import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type DataStore,
  type FetchLike,
  type PaginatedDataStoreList,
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

const WORKSPACE = {
  subscriptionId: "sub-id",
  resourceGroupName: "rg-name",
  workspaceName: "ws-name",
};

const TEMPLATE_PREFIX =
  "/datastore/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}";

const WORKSPACE_PREFIX =
  "/datastore/v1.0/subscriptions/sub-id/resourceGroups/rg-name" +
  "/providers/Microsoft.MachineLearningServices/workspaces/ws-name";

const DATASTORE: DataStore = {
  name: "blob-store",
  dataStoreType: "AzureBlob",
  hasBeenValidated: true,
  azureStorageSection: { accountName: "acct", containerName: "container", protocol: "https" },
  tags: { team: "ml" },
};

const PAGE: PaginatedDataStoreList = {
  continuationToken: "next-token",
  nextLink: "https://azure.local/next",
  value: [DATASTORE],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(8);
    expect(new Set(keys).size).toBe(8);
    expect(keys).toContain(`GET ${TEMPLATE_PREFIX}/datastores`);
    expect(keys).toContain(`PUT ${TEMPLATE_PREFIX}/default/{name}`);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listDatastores sends GET with query parameters and repeated names", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const client = new OrchidClient({ fetch });
    const result = await client.listDatastores({
      ...WORKSPACE,
      dataStoreNames: ["a", "b"],
      continuationToken: "token",
      count: 10,
      includeSecret: false,
    });
    expect(result).toEqual(PAGE);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://azure.local");
    expect(url.pathname).toBe(`${WORKSPACE_PREFIX}/datastores`);
    expect(url.searchParams.getAll("dataStoreNames")).toEqual(["a", "b"]);
    expect(url.searchParams.get("continuationToken")).toBe("token");
    expect(url.searchParams.get("count")).toBe("10");
    expect(url.searchParams.get("includeSecret")).toBe("false");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createDatastore issues POST with the JSON body and query flags", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = createClient({ fetch, accessToken: "token-value" });
    await client.createDatastore({ ...WORKSPACE, createIfNotExists: true, skipValidation: false }, DATASTORE);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${WORKSPACE_PREFIX}/datastores`);
    expect(url.searchParams.get("createIfNotExists")).toBe("true");
    expect(url.searchParams.get("skipValidation")).toBe("false");
  });

  test("getDatastore encodes the datastore name and returns the payload", async () => {
    const { fetch, calls } = mockFetch(() => json(DATASTORE));
    const client = new OrchidClient({ fetch });
    const result = await client.getDatastore({ ...WORKSPACE, name: "blob store" });
    expect(result).toEqual(DATASTORE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${WORKSPACE_PREFIX}/datastores/blob%20store`);
  });

  test("updateDatastore issues PUT and deleteDatastore issues DELETE", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.updateDatastore({ ...WORKSPACE, name: "blob-store", skipValidation: true }, DATASTORE);
    await client.deleteDatastore({ ...WORKSPACE, name: "blob-store" });
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${WORKSPACE_PREFIX}/datastores/blob-store`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${WORKSPACE_PREFIX}/datastores/blob-store`);
  });

  test("deleteAllDatastores, getDefaultDatastore and setDefaultDatastore hit their paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/default") ? json(DATASTORE) : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    await client.deleteAllDatastores(WORKSPACE);
    const defaultStore = await client.getDefaultDatastore(WORKSPACE);
    await client.setDefaultDatastore({ ...WORKSPACE, name: "blob-store" });
    expect(defaultStore).toEqual(DATASTORE);
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "GET", "PUT"]);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `${WORKSPACE_PREFIX}/datastores`,
      `${WORKSPACE_PREFIX}/default`,
      `${WORKSPACE_PREFIX}/default/blob-store`,
    ]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(DATASTORE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getDefaultDatastore(WORKSPACE)).resolves.toEqual(DATASTORE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "TransientError" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getDefaultDatastore(WORKSPACE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "TransientError" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "UserError" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getDefaultDatastore(WORKSPACE)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getDefaultDatastore(WORKSPACE)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols, CRLF headers and missing path parameters", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(`${WORKSPACE_PREFIX}/default`)).toThrow("Unsupported protocol");
    const headerClient = new OrchidClient({ headers: { "X-Test": "bad\r\nvalue" } });
    await expect(headerClient.getDefaultDatastore(WORKSPACE)).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    await expect(
      new OrchidClient().getDefaultDatastore({ ...WORKSPACE, workspaceName: "" })
    ).rejects.toThrow("Missing required path parameter");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getDefaultDatastore(WORKSPACE, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(8);
    expect(new Set(keys).size).toBe(8);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("datastores_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "datastores_list");
    if (!tool) {
      throw new Error("datastores_list tool missing");
    }
    const result = await tool.handler({ ...WORKSPACE, count: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PAGE));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("count")).toBe("5");
  });

  test("datastores_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "UserError" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("datastores_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("datastores_get", { ...WORKSPACE, name: "blob-store" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("datastores_update sends the datastore body and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("datastores_update", {
      ...WORKSPACE,
      name: "blob-store",
      datastore: DATASTORE,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("PUT");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });

  test("datastores_delete_all handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "datastores_delete_all");
    if (!tool) {
      throw new Error("datastores_delete_all tool missing");
    }
    const result = await tool.handler(WORKSPACE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
