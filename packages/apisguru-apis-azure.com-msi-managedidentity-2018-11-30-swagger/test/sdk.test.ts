import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Identity,
  type OperationListResult,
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

const IDENTITY: Identity = {
  id: "/subscriptions/subid/resourcegroups/rgName/providers/Microsoft.ManagedIdentity/userAssignedIdentities/identityName",
  location: "cus",
  name: "identityName",
  properties: {
    clientId: "clientGUID",
    principalId: "identityObjectID",
    tenantId: "tenantGUID",
  },
  tags: { key1: "value1" },
  type: "Microsoft.ManagedIdentity/userAssignedIdentities",
};

const IDENTITY_LIST = { nextLink: "https://serviceRoot/next", value: [IDENTITY] };

const OPERATIONS: OperationListResult = {
  nextLink: "https://serviceRoot/providers/Microsoft.ManagedIdentity/operations?$skiptoken=X",
  value: [{ name: "Microsoft.ManagedIdentity/userAssignedIdentities/read", display: { operation: "read" } }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.ManagedIdentity/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ManagedIdentity/userAssignedIdentities",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ManagedIdentity/userAssignedIdentities",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ManagedIdentity/userAssignedIdentities/{resourceName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ManagedIdentity/userAssignedIdentities/{resourceName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ManagedIdentity/userAssignedIdentities/{resourceName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ManagedIdentity/userAssignedIdentities/{resourceName}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(OPERATIONS);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.ManagedIdentity/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-11-30");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("list operations interpolate and encode path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(IDENTITY_LIST));
    const client = createClient({ fetch });
    await client.userAssignedIdentitiesListBySubscription({ subscriptionId: "sub id" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.ManagedIdentity/userAssignedIdentities"
    );
    await client.userAssignedIdentitiesListByResourceGroup({
      subscriptionId: "sub",
      resourceGroupName: "rg name",
    });
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg%20name/providers/Microsoft.ManagedIdentity/userAssignedIdentities"
    );
  });

  test("get sends bearer token and returns the identity", async () => {
    const { fetch, calls } = mockFetch(() => json(IDENTITY));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.userAssignedIdentitiesGet({
      subscriptionId: "sub",
      resourceGroupName: "rgName",
      resourceName: "identityName",
    });
    expect(result).toEqual(IDENTITY);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rgName/providers/Microsoft.ManagedIdentity/userAssignedIdentities/identityName"
    );
  });

  test("createOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(IDENTITY, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.userAssignedIdentitiesCreateOrUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rgName",
      resourceName: "identityName",
      body: { location: "cus", tags: { env: "test" } },
    });
    expect(result.name).toBe("identityName");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("update issues PATCH and delete tolerates an empty 204 body", async () => {
    const patchMock = mockFetch(() => json(IDENTITY));
    const client = new OrchidClient({ fetch: patchMock.fetch });
    await client.userAssignedIdentitiesUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rgName",
      resourceName: "identityName",
      body: { tags: { key1: "value1" } },
    });
    expect(patchMock.calls[0]?.method).toBe("PATCH");
    const deleteMock = mockFetch(() => new Response(null, { status: 204 }));
    const deleting = new OrchidClient({ fetch: deleteMock.fetch });
    const result = await deleting.userAssignedIdentitiesDelete({
      subscriptionId: "sub",
      resourceGroupName: "rgName",
      resourceName: "identityName",
    });
    expect(result).toBeUndefined();
    expect(deleteMock.calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(IDENTITY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.userAssignedIdentitiesGet({ subscriptionId: "s", resourceGroupName: "rg", resourceName: "n" })
    ).resolves.toEqual(IDENTITY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.ManagedIdentity/operations")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      client.userAssignedIdentitiesListBySubscription({ subscriptionId: "" })
    ).toThrow("Missing required path parameter");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(7);
    expect(keys).toContain("GET /providers/Microsoft.ManagedIdentity/operations");
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ManagedIdentity/userAssignedIdentities/{resourceName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OPERATIONS));
  });

  test("identity tool validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("user_assigned_identities_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("user_assigned_identities_get", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      resourceName: "n",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("list_by_resource_group returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(IDENTITY_LIST)).fetch }));
    const ok = await server.callTool("user_assigned_identities_list_by_resource_group", {
      subscriptionId: "sub",
      resourceGroupName: "rgName",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(IDENTITY_LIST));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });

  test("delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "user_assigned_identities_delete");
    if (!tool) {
      throw new Error("user_assigned_identities_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rgName",
      resourceName: "identityName",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
