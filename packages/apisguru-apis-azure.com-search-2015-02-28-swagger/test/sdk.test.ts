import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SearchManagementClient,
  createClient,
  type FetchLike,
  type SearchServiceCreateOrUpdateParameters,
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg-search";
const SERVICE = "my-search-service";
const SERVICE_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Search/searchServices`;
const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${SERVICE_TEMPLATE}`,
      `DELETE ${SERVICE_TEMPLATE}/{serviceName}`,
      `PUT ${SERVICE_TEMPLATE}/{serviceName}`,
      `POST ${SERVICE_TEMPLATE}/{serviceName}/listAdminKeys`,
      `GET ${SERVICE_TEMPLATE}/{serviceName}/listQueryKeys`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("SearchManagementClient", () => {
  test("listServices targets the management host with api-version and decodes JSON", async () => {
    const payload = {
      value: [{ id: "/subscriptions/x/searchServices/svc", name: SERVICE, location: "westus" }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new SearchManagementClient({ fetch, token: "secret-token" });
    const result = await client.listServices(SUBSCRIPTION, RESOURCE_GROUP);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(SERVICE_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-02-28");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("createOrUpdateService sends a JSON body and returns the created service", async () => {
    const body: SearchServiceCreateOrUpdateParameters = {
      location: "westus",
      tags: { env: "test" },
      properties: { replicaCount: 2, partitionCount: 1, sku: { name: "standard" } },
    };
    const created = { id: "/subscriptions/x/searchServices/svc", name: SERVICE, location: "westus" };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = createClient({ fetch });
    const result = await client.createOrUpdateService(SUBSCRIPTION, RESOURCE_GROUP, SERVICE, body);
    expect(result).toEqual(created);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVICE_PATH}/${SERVICE}`);
  });

  test("listAdminKeys posts and listQueryKeys gets, both resolving keys", async () => {
    const adminKeys = { primaryKey: "primary", secondaryKey: "secondary" };
    const queryKeys = { value: [{ key: "q1", name: "query-key-1" }] };
    const { fetch, calls } = mockFetch((_url, _init, call) => (call === 1 ? json(adminKeys) : json(queryKeys)));
    const client = createClient({ fetch });
    await expect(client.listAdminKeys(SUBSCRIPTION, RESOURCE_GROUP, SERVICE)).resolves.toEqual(adminKeys);
    await expect(client.listQueryKeys(SUBSCRIPTION, RESOURCE_GROUP, SERVICE)).resolves.toEqual(queryKeys);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[1]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVICE_PATH}/${SERVICE}/listAdminKeys`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${SERVICE_PATH}/${SERVICE}/listQueryKeys`);
  });

  test("deleteService resolves undefined on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch });
    await expect(client.deleteService(SUBSCRIPTION, RESOURCE_GROUP, SERVICE)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVICE_PATH}/${SERVICE}`);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload = { primaryKey: "primary" };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new SearchManagementClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAdminKeys(SUBSCRIPTION, RESOURCE_GROUP, SERVICE)).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new SearchManagementClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listServices(SUBSCRIPTION, RESOURCE_GROUP).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new SearchManagementClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.listQueryKeys(SUBSCRIPTION, RESOURCE_GROUP, "..")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new SearchManagementClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listServices(SUBSCRIPTION, RESOURCE_GROUP)).rejects.toThrow("Malformed JSON response");

    expect(() => new SearchManagementClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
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
  });

  test("services_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: SERVICE }] }));
    const tools = createMcpTools(new SearchManagementClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "services_list");
    if (!tool) {
      throw new Error("services_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"my-search-service\"}]}");
  });

  test("admin_keys_list validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new SearchManagementClient({ fetch }));
    const invalid = await server.callTool("admin_keys_list", { subscriptionId: "", resourceGroupName: "rg" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("admin_keys_list", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serviceName: SERVICE,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("services_create_or_update tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: SERVICE }, 201));
    const server = createMcpServer(new SearchManagementClient({ fetch }));
    const result = await server.callTool("services_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serviceName: SERVICE,
      body: { location: "westus", properties: { replicaCount: 1 } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      properties: { replicaCount: 1 },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
