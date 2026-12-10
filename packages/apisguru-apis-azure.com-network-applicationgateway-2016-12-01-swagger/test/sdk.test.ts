import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  BACKEND_HEALTH,
  GATEWAY,
  GATEWAY_LIST,
  GATEWAY_NAME,
  GATEWAY_PATH,
  LOCATION,
  RESOURCE_GROUP,
  SUB_ID,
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

const GATEWAY_PARAMS = { resourceGroupName: RESOURCE_GROUP, applicationGatewayName: GATEWAY_NAME } as const;
const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways";
const RESOURCE_GROUP_PATH = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways`;
const GATEWAY_TEMPLATE = `${RESOURCE_GROUP_PATH}/{applicationGatewayName}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `GET ${SUBSCRIPTION_PATH}`,
      `GET ${RESOURCE_GROUP_PATH}`,
      `DELETE ${GATEWAY_TEMPLATE}`,
      `GET ${GATEWAY_TEMPLATE}`,
      `PUT ${GATEWAY_TEMPLATE}`,
      `POST ${GATEWAY_TEMPLATE}/backendhealth`,
      `POST ${GATEWAY_TEMPLATE}/start`,
      `POST ${GATEWAY_TEMPLATE}/stop`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(8);
  });
});

describe("OrchidClient", () => {
  test("listAll hits the subscription path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listAll();
    expect(result).toEqual(GATEWAY_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(`/subscriptions/${SUB_ID}/providers/Microsoft.Network/applicationGateways`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2016-12-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("list scopes the listing to one resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.list(RESOURCE_GROUP);
    expect(result.value).toHaveLength(1);
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/applicationGateways`
    );
  });

  test("get interpolates resource group and gateway name into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.get(GATEWAY_PARAMS);
    expect(result.properties?.sku).toEqual({ name: "Standard_Medium", tier: "Standard", capacity: 2 });
    expect(calls[0]?.url.pathname).toBe(GATEWAY_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdate sends the PUT body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const created = await client.createOrUpdate(GATEWAY_PARAMS, {
      location: LOCATION,
      properties: { sku: { name: "Standard_Small", tier: "Standard" } },
    });
    expect(created.name).toBe(GATEWAY_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: LOCATION,
      properties: { sku: { name: "Standard_Small", tier: "Standard" } },
    });
  });

  test("delete tolerates a 204 No Content response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const deleted = await client.deleteGateway(GATEWAY_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.pathname).toBe(GATEWAY_PATH);
  });

  test("start and stop post to the lifecycle sub-paths", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.start(GATEWAY_PARAMS);
    await client.stop(GATEWAY_PARAMS);
    expect(calls.map((call) => call.url.pathname)).toEqual([`${GATEWAY_PATH}/start`, `${GATEWAY_PATH}/stop`]);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
  });

  test("backendHealth posts and forwards the $expand query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(BACKEND_HEALTH));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const health = await client.backendHealth(GATEWAY_PARAMS, "BackendHttpSettings");
    expect(health.backendAddressPools?.[0]?.backendHttpSettingsCollection?.[0]?.servers?.[0]?.health).toBe("Up");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(`${GATEWAY_PATH}/backendhealth`);
    expect(calls[0]?.url.searchParams.get("$expand")).toBe("BackendHttpSettings");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2016-12-01");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(GATEWAY)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get(GATEWAY_PARAMS)).resolves.toEqual(GATEWAY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAll().catch((err: unknown) => err);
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
    await expect(client.get(GATEWAY_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listAll()).rejects.toThrow("Malformed JSON response");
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
    expect(() => ftpClient.buildUrl("/applicationGateways")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listAll({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.get(GATEWAY_PARAMS);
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

  test("application_gateways_list_all handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(GATEWAY_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "application_gateways_list_all");
    if (!tool) {
      throw new Error("application_gateways_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(GATEWAY_LIST));
  });

  test("application_gateways_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("application_gateways_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      applicationGatewayName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("application_gateways_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      applicationGatewayName: GATEWAY_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create_or_update, delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(GATEWAY)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      applicationGatewayName: GATEWAY_NAME,
    };
    const created = await server.callTool("application_gateways_create_or_update", {
      ...base,
      parameters: { location: LOCATION, properties: { sku: { name: "Standard_Small" } } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(GATEWAY_NAME);
    const deleted = await server.callTool("application_gateways_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("lifecycle and backend health tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/backendhealth") ? json(BACKEND_HEALTH) : new Response(null, { status: 200 })
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      applicationGatewayName: GATEWAY_NAME,
    };
    await server.callTool("application_gateways_start", base);
    await server.callTool("application_gateways_stop", base);
    const health = await server.callTool("application_gateways_backend_health", { ...base, expand: "pool1" });
    expect(health.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${GATEWAY_PATH}/start`,
      `${GATEWAY_PATH}/stop`,
      `${GATEWAY_PATH}/backendhealth`,
    ]);
    expect(calls[2]?.url.searchParams.get("$expand")).toBe("pool1");
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
