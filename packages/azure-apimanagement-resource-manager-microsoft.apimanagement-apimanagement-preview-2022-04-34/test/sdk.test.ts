import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext } from "../src/mcp.js";

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(responses: MockResponse[]): { fetch: FetchLike; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(next.body ?? "", {
      status: next.status ?? 200,
      headers: next.headers ?? { "content-type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const scope = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-apim",
  serviceName: "apim-prod",
};

const connectionBody = {
  id: "/subscriptions/sub-1/resourceGroups/rg-apim/providers/Microsoft.ApiManagement/service/apim-prod/privateEndpointConnections/pec-1",
  properties: {
    privateLinkServiceConnectionState: {
      status: "Approved",
      description: "approved by operator",
    },
  },
};

describe("SDK endpoint manifest", () => {
  test("declares the six OpenAPI operations with no duplicates", () => {
    expect(SDK_ENDPOINTS.length).toBe(6);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(6);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).toEqual([
      "PrivateEndpointConnection_ListByService",
      "PrivateEndpointConnection_GetByName",
      "PrivateEndpointConnection_CreateOrUpdate",
      "PrivateEndpointConnection_Delete",
      "PrivateEndpointConnection_ListPrivateLinkResources",
      "PrivateEndpointConnection_GetPrivateLinkResource",
    ]);
  });
});

describe("ApiManagementClient", () => {
  test("lists private endpoint connections for a service scope", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ value: [connectionBody], nextLink: "https://next" }) },
    ]);
    const client = createClient({ baseUrl: "https://management.azure.test", fetch });
    const result = await client.listByService(scope);
    expect(result.value?.length).toBe(1);
    expect(result.nextLink).toBe("https://next");
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-apim/providers/Microsoft.ApiManagement/service/apim-prod/privateEndpointConnections"
    );
    expect(url.searchParams.get("api-version")).toBe("2022-04-01-preview");
  });

  test("gets a connection by name and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify(connectionBody) }]);
    const client = new ApiManagementClient({
      baseUrl: "https://management.azure.test",
      fetch,
      accessToken: "token-value",
      subscriptionId: "sub-1",
    });
    const connection = await client.getByName(
      { resourceGroupName: "rg-apim", serviceName: "apim-prod" },
      "pec-1"
    );
    expect(connection.properties?.privateLinkServiceConnectionState?.status).toBe("Approved");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/privateEndpointConnections/pec-1")).toBe(true);
  });

  test("creates or updates a connection with a JSON body", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify(connectionBody) }]);
    const client = createClient({ baseUrl: "https://management.azure.test", fetch });
    const updated = await client.createOrUpdate(scope, "pec-1", {
      properties: { privateLinkServiceConnectionState: { status: "Approved" } },
    });
    expect(updated.id).toContain("pec-1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}").properties.privateLinkServiceConnectionState.status).toBe(
      "Approved"
    );
  });

  test("deletes a connection and tolerates an empty 200 body", async () => {
    const { fetch, calls } = mockFetch([{ status: 200, body: "" }]);
    const client = createClient({ baseUrl: "https://management.azure.test", fetch });
    const result = await client.delete(scope, "pec-1");
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/privateEndpointConnections/pec-1")).toBe(true);
  });

  test("lists and gets private link resources", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ value: [{ name: "apim", properties: { groupId: "apim" } }] }) },
      { body: JSON.stringify({ name: "apim", properties: { groupId: "apim", requiredMembers: ["apim"] } }) },
    ]);
    const client = createClient({ baseUrl: "https://management.azure.test", fetch });
    const listed = await client.listPrivateLinkResources(scope);
    expect(listed.value?.[0]?.properties?.groupId).toBe("apim");
    const single = await client.getPrivateLinkResource(scope, "apim");
    expect(single.properties?.requiredMembers).toEqual(["apim"]);
    expect(calls.length).toBe(2);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/privateLinkResources/apim")).toBe(true);
  });

  test("retries a 429 response honouring retry-after and then succeeds", async () => {
    const { fetch, calls } = mockFetch([
      { status: 429, body: "throttled", headers: { "retry-after": "0" } },
      { body: JSON.stringify({ value: [] }) },
    ]);
    const client = createClient({ baseUrl: "https://management.azure.test", fetch, baseDelayMs: 1 });
    const result = await client.listByService(scope);
    expect(result.value).toEqual([]);
    expect(calls.length).toBe(2);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const { fetch } = mockFetch([
      { status: 404, body: JSON.stringify({ error: { code: "NotFound", message: "missing" } }) },
    ]);
    const client = createClient({ baseUrl: "https://management.azure.test", fetch, baseDelayMs: 1 });
    const failure = client.getByName(scope, "missing");
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      expect((error as ApiError).status).toBe(404);
      expect((error as ApiError).body).toEqual({ error: { code: "NotFound", message: "missing" } });
    }
  });

  test("rejects path traversal, CRLF injection and missing subscription ids", () => {
    expect(() =>
      buildUrl("https://management.azure.test", "/x/{name}", { name: "../admin" })
    ).toThrow();
    expect(() => createClient({ accessToken: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
    const client = createClient({ baseUrl: "https://management.azure.test" });
    expect(() => client.listByService({ resourceGroupName: "rg", serviceName: "svc" })).toThrow(
      "Missing subscriptionId"
    );
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({
      baseUrl: "https://management.azure.test",
      fetch: hanging,
      timeoutMs: 5,
      maxRetries: 0,
    });
    await expect(client.listByService(scope)).rejects.toThrow();
  });
});

describe("MCP server tools", () => {
  test("exposes one tool per endpoint with strict schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
  });

  test("invokes the SDK client through tool handlers", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify(connectionBody) },
      { status: 200, body: "" },
    ]);
    const context = createToolContext({ baseUrl: "https://management.azure.test", fetch });
    const connection = await callTool(
      "apim_privateEndpointConnection_getByName",
      { ...scope, privateEndpointConnectionName: "pec-1" },
      context
    );
    expect((connection as { id: string }).id).toContain("pec-1");
    await callTool(
      "apim_privateEndpointConnection_delete",
      { ...scope, privateEndpointConnectionName: "pec-1" },
      context
    );
    expect(calls.map((call) => call.method)).toEqual(["GET", "DELETE"]);
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({
      baseUrl: "https://management.azure.test",
      fetch: mockFetch([{ body: "{}" }]).fetch,
    });
    await expect(callTool("apim_missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(
      callTool(
        "apim_privateEndpointConnection_getByName",
        { ...scope, privateEndpointConnectionName: "" },
        context
      )
    ).rejects.toThrow();
    await expect(
      callTool("apim_privateEndpointConnection_listByService", { ...scope, extra: 1 }, context)
    ).rejects.toThrow();
  });
});
