import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  CONFIGS_PATH,
  CONFIG_ID,
  CONFIG_LIST,
  CONFIG_PATH,
  CREATE_BODY,
  COMPONENT_PATH,
  RESOURCE_GROUP,
  RESOURCE_NAME,
  SUB_ID,
  VSO_CONFIG,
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

const COMPONENT_PARAMS = { resourceGroupName: RESOURCE_GROUP, resourceName: RESOURCE_NAME } as const;
const CONFIG_PARAMS = { ...COMPONENT_PARAMS, workItemConfigId: CONFIG_ID } as const;

const COMPONENT_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}";
const CONFIGS_TEMPLATE = `${COMPONENT_TEMPLATE}/WorkItemConfigs`;
const CONFIG_TEMPLATE = `${CONFIGS_TEMPLATE}/{workItemConfigId}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `GET ${COMPONENT_TEMPLATE}/DefaultWorkItemConfig`,
      `GET ${CONFIGS_TEMPLATE}`,
      `POST ${CONFIGS_TEMPLATE}`,
      `DELETE ${CONFIG_TEMPLATE}`,
      `GET ${CONFIG_TEMPLATE}`,
      `PATCH ${CONFIG_TEMPLATE}`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(6);
  });
});

describe("OrchidClient", () => {
  test("listWorkItemConfigs hits the collection path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(CONFIG_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listWorkItemConfigs(COMPONENT_PARAMS);
    expect(result.value).toHaveLength(2);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(CONFIGS_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2015-05-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("getDefaultWorkItemConfig reads the DefaultWorkItemConfig path", async () => {
    const { fetch, calls } = mockFetch(() => json(VSO_CONFIG));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.getDefaultWorkItemConfig(COMPONENT_PARAMS);
    expect(result.IsDefault).toBe(true);
    expect(calls[0]?.url.pathname).toBe(`${COMPONENT_PATH}/DefaultWorkItemConfig`);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createWorkItemConfig posts the body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(VSO_CONFIG, 200));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const created = await client.createWorkItemConfig(COMPONENT_PARAMS, CREATE_BODY);
    expect(created.ConnectorId).toBe(VSO_CONFIG.ConnectorId);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CREATE_BODY);
  });

  test("getWorkItemConfig interpolates the config id and updateWorkItemConfig uses PATCH", async () => {
    const { fetch, calls } = mockFetch(() => json(VSO_CONFIG));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const fetched = await client.getWorkItemConfig(CONFIG_PARAMS);
    expect(fetched.Id).toBe(VSO_CONFIG.Id);
    const updated = await client.updateWorkItemConfig(CONFIG_PARAMS, { ValidateOnly: true });
    expect(updated.ConfigDisplayName).toBe(VSO_CONFIG.ConfigDisplayName);
    expect(calls.map((call) => call.method)).toEqual(["GET", "PATCH"]);
    expect(calls[1]?.url.pathname).toBe(CONFIG_PATH);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ ValidateOnly: true });
  });

  test("deleteWorkItemConfig tolerates an empty 200 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const deleted = await client.deleteWorkItemConfig(CONFIG_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.pathname).toBe(CONFIG_PATH);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(VSO_CONFIG)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getWorkItemConfig(CONFIG_PARAMS)).resolves.toEqual(VSO_CONFIG);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listWorkItemConfigs(COMPONENT_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getDefaultWorkItemConfig(COMPONENT_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listWorkItemConfigs(COMPONENT_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/components")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json(VSO_CONFIG));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      headers: { "X-Trace": "ok\r\nInjected: 1" },
    });
    await expect(client.getWorkItemConfig(CONFIG_PARAMS)).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listWorkItemConfigs(COMPONENT_PARAMS, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(VSO_CONFIG));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getWorkItemConfig(CONFIG_PARAMS);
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

  test("work_item_configurations_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json(CONFIG_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "work_item_configurations_list");
    if (!tool) {
      throw new Error("work_item_configurations_list tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      resourceName: RESOURCE_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CONFIG_LIST));
    expect(calls[0]?.url.pathname).toBe(CONFIGS_PATH);
  });

  test("work_item_configurations_get_item validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("work_item_configurations_get_item", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      resourceName: RESOURCE_NAME,
      workItemConfigId: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("work_item_configurations_get_item", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      resourceName: RESOURCE_NAME,
      workItemConfigId: CONFIG_ID,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create, update and delete tools round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(VSO_CONFIG)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, resourceName: RESOURCE_NAME };
    const created = await server.callTool("work_item_configurations_create", { ...base, body: CREATE_BODY });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").Id).toBe(VSO_CONFIG.Id);
    const updated = await server.callTool("work_item_configurations_update_item", {
      ...base,
      workItemConfigId: CONFIG_ID,
      body: { ValidateOnly: true },
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("work_item_configurations_delete", {
      ...base,
      workItemConfigId: CONFIG_ID,
    });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["POST", "PATCH", "DELETE"]);
  });

  test("get_default tool dispatches to the default work item config endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json(VSO_CONFIG));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const result = await server.callTool("work_item_configurations_get_default", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      resourceName: RESOURCE_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(`${COMPONENT_PATH}/DefaultWorkItemConfig`);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
