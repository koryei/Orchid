import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  DATASTORE,
  DATASTORE_LIST,
  DATASTORE_NAME,
  DATASTORE_PATH,
  DATASTORE_TEMPLATE,
  DATASTORES_PATH,
  DATASTORES_TEMPLATE,
  DEFAULT_DATASTORE,
  ERROR_BODY,
  RESOURCE_GROUP,
  SUB_ID,
  WORKSPACE,
  WORKSPACE_PATH,
  WORKSPACE_TEMPLATE,
} from "./fixtures";

interface Recorded {
  url: URL;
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
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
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

const WORKSPACE_PARAMS = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, workspaceName: WORKSPACE };
const DATASTORE_PARAMS = { ...WORKSPACE_PARAMS, name: DATASTORE_NAME };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `DELETE ${DATASTORES_TEMPLATE}`,
      `GET ${DATASTORES_TEMPLATE}`,
      `POST ${DATASTORES_TEMPLATE}`,
      `DELETE ${DATASTORE_TEMPLATE}`,
      `GET ${DATASTORE_TEMPLATE}`,
      `PUT ${DATASTORE_TEMPLATE}`,
      `GET ${WORKSPACE_TEMPLATE}/default`,
      `PUT ${WORKSPACE_TEMPLATE}/default/{name}`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(8);
  });
});

describe("OrchidClient", () => {
  test("list hits the workspace datastores path with query parameters and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(DATASTORE_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.list(WORKSPACE_PARAMS, {
      dataStoreNames: ["a", "b"],
      continuationToken: "token",
      count: 10,
      includeSecret: true,
    });
    expect(result).toEqual(DATASTORE_LIST);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.url.origin).toBe("https://azure.local");
    expect(call?.url.pathname).toBe(DATASTORES_PATH);
    expect(call?.url.searchParams.getAll("dataStoreNames")).toEqual(["a", "b"]);
    expect(call?.url.searchParams.get("continuationToken")).toBe("token");
    expect(call?.url.searchParams.get("count")).toBe("10");
    expect(call?.url.searchParams.get("includeSecret")).toBe("true");
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("get interpolates the datastore name into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(DATASTORE));
    const client = new OrchidClient({ fetch });
    const result = await client.get(DATASTORE_PARAMS);
    expect(result.dataStoreType).toBe("AzureBlob");
    expect(calls[0]?.url.pathname).toBe(DATASTORE_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("create posts the datastore body as JSON with upsert flags", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.create(WORKSPACE_PARAMS, DATASTORE, { createIfNotExists: true, skipValidation: false });
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url.pathname).toBe(DATASTORES_PATH);
    expect(call?.url.searchParams.get("createIfNotExists")).toBe("true");
    expect(call?.url.searchParams.get("skipValidation")).toBe("false");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(DATASTORE);
  });

  test("update uses PUT and delete tolerates a 200 response with no body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.update(DATASTORE_PARAMS, DATASTORE);
    const deleted = await client.delete(DATASTORE_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
    expect(calls[0]?.url.pathname).toBe(DATASTORE_PATH);
  });

  test("getDefault and setDefault target the workspace default sub-paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/default") ? json(DEFAULT_DATASTORE) : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    const current = await client.getDefault(WORKSPACE_PARAMS);
    expect(current.name).toBe("default-store");
    await client.setDefault(DATASTORE_PARAMS);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${WORKSPACE_PATH}/default`,
      `${WORKSPACE_PATH}/default/${DATASTORE_NAME}`,
    ]);
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT"]);
  });

  test("deleteAll issues a DELETE on the datastores collection", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = createClient({ fetch });
    await client.deleteAll(WORKSPACE_PARAMS);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.pathname).toBe(DATASTORES_PATH);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(DATASTORE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get(DATASTORE_PARAMS)).resolves.toEqual(DATASTORE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json(ERROR_BODY, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.list(WORKSPACE_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual(ERROR_BODY);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json(ERROR_BODY, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.get(DATASTORE_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.list(WORKSPACE_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/datastores")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.list(WORKSPACE_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(DATASTORE));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.get(DATASTORE_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("datastore_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(DATASTORE_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "datastore_list");
    if (!tool) {
      throw new Error("datastore_list tool missing");
    }
    const result = await tool.handler(WORKSPACE_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(DATASTORE_LIST));
  });

  test("datastore_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json(ERROR_BODY, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("datastore_get", { ...DATASTORE_PARAMS, name: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("datastore_get", DATASTORE_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("datastore_create, datastore_update and datastore_delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("datastore_create", {
      ...WORKSPACE_PARAMS,
      dataStore: DATASTORE,
    });
    expect(created.isError).toBeUndefined();
    expect(created.content[0]?.text).toBe("null");
    const updated = await server.callTool("datastore_update", {
      ...DATASTORE_PARAMS,
      dataStore: { ...DATASTORE, tags: { a: "b" } },
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("datastore_delete", DATASTORE_PARAMS);
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["POST", "PUT", "DELETE"]);
    expect(calls.map((call) => call.url.pathname)).toEqual([DATASTORES_PATH, DATASTORE_PATH, DATASTORE_PATH]);
  });

  test("default and delete-all tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/default") ? json(DEFAULT_DATASTORE) : new Response(null, { status: 200 })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    await server.callTool("datastore_delete_all", WORKSPACE_PARAMS);
    const current = await server.callTool("datastore_get_default", WORKSPACE_PARAMS);
    expect(current.isError).toBeUndefined();
    await server.callTool("datastore_set_default", DATASTORE_PARAMS);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `DELETE ${DATASTORES_PATH}`,
      `GET ${WORKSPACE_PATH}/default`,
      `PUT ${WORKSPACE_PATH}/default/${DATASTORE_NAME}`,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
