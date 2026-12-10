import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ServerConnectionPolicy,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : null,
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

const POLICY_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/connectionPolicies/{connectionPolicyName}";

const CONCRETE_PATH =
  "/subscriptions/00000000-1111-2222-3333-444444444444/resourceGroups/test-1234/providers/Microsoft.Sql/servers/test-5678/connectionPolicies/default";

const POLICY: ServerConnectionPolicy = {
  id: CONCRETE_PATH,
  location: "West US",
  name: "default",
  properties: { connectionType: "Default" },
  type: "Microsoft.Sql/servers/connectionPolicies",
};

const PATH_PARAMS = {
  subscriptionId: "00000000-1111-2222-3333-444444444444",
  resourceGroupName: "test-1234",
  serverName: "test-5678",
  connectionPolicyName: "default",
} as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([`GET ${POLICY_TEMPLATE}`, `PUT ${POLICY_TEMPLATE}`]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).toEqual([
      "ServerConnectionPolicies_Get",
      "ServerConnectionPolicies_CreateOrUpdate",
    ]);
  });
});

describe("OrchidClient", () => {
  test("serverConnectionPoliciesGet hits the policy path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const client = new OrchidClient({ fetch });
    const result = await client.serverConnectionPoliciesGet(PATH_PARAMS);
    expect(result).toEqual(POLICY);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(CONCRETE_PATH);
    expect(url.searchParams.get("api-version")).toBe("2014-04-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are URI-encoded and the bearer token is sent", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const client = createClient({ fetch, accessToken: "token-value" });
    await client.serverConnectionPoliciesGet({
      ...PATH_PARAMS,
      resourceGroupName: "group name",
      serverName: "server/1",
      apiVersion: "2014-04-01",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/00000000-1111-2222-3333-444444444444/resourceGroups/group%20name/providers/Microsoft.Sql/servers/server%2F1/connectionPolicies/default"
    );
    expect(url.searchParams.get("api-version")).toBe("2014-04-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("serverConnectionPoliciesCreateOrUpdate issues PUT with the JSON body", async () => {
    const updated: ServerConnectionPolicy = { ...POLICY, properties: { connectionType: "Proxy" } };
    const { fetch, calls } = mockFetch(() => json(updated, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.serverConnectionPoliciesCreateOrUpdate({
      ...PATH_PARAMS,
      body: { properties: { connectionType: "Proxy" } },
    });
    expect(result.properties.connectionType).toBe("Proxy");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { connectionType: "Proxy" } });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(POLICY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.serverConnectionPoliciesGet(PATH_PARAMS)).resolves.toEqual(POLICY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.serverConnectionPoliciesGet(PATH_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.serverConnectionPoliciesGet(PATH_PARAMS)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.serverConnectionPoliciesGet(PATH_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
    expect(() => client.serverConnectionPoliciesGet({ ...PATH_PARAMS, serverName: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.serverConnectionPoliciesGet(PATH_PARAMS, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(2);
    expect(keys).toContain(`GET ${POLICY_TEMPLATE}`);
    expect(keys).toContain(`PUT ${POLICY_TEMPLATE}`);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("server_connection_policies_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "server_connection_policies_get");
    if (!tool) {
      throw new Error("server_connection_policies_get tool missing");
    }
    const result = await tool.handler(PATH_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(POLICY));
    expect(calls[0]?.method).toBe("GET");
  });

  test("server_connection_policies_create_or_update validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("server_connection_policies_create_or_update", {
      ...PATH_PARAMS,
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("server_connection_policies_create_or_update", {
      ...PATH_PARAMS,
      body: { properties: { connectionType: "Redirect" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_or_update handler serializes the policy and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...POLICY, properties: { connectionType: "Proxy" } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("server_connection_policies_create_or_update", {
      ...PATH_PARAMS,
      body: { location: "West US", properties: { connectionType: "Proxy" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(ok.content[0]?.text ?? "{}").properties.connectionType).toBe("Proxy");
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "West US",
      properties: { connectionType: "Proxy" },
    });
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
