import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const POLICY_DESCRIPTIONS_PATH =
  "/subscriptions/sub-123/resourceGroups/rg-demo/providers/Microsoft.ApiManagement/service/svc-demo/policyDescriptions";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
}

const BASE_PARAMS = {
  subscriptionId: "sub-123",
  resourceGroupName: "rg-demo",
  serviceName: "svc-demo",
};

const PAGE = {
  count: 1,
  value: [
    {
      id: "/subscriptions/sub-123/resourceGroups/rg-demo/providers/Microsoft.ApiManagement/service/svc-demo/policyDescriptions/policy",
      type: "Microsoft.ApiManagement/service/policyDescriptions",
      name: "policy",
      properties: { description: "Policy configuration", scope: 1 },
    },
  ],
};

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyDescriptions",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("PolicyDescription_ListByService");
  });
});

describe("ApiManagementClient", () => {
  test("lists policy descriptions with api-version, scope and auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const client = new ApiManagementClient({ fetch, accessToken: "token-123" });
    const result = await client.policyDescriptionListByService({ ...BASE_PARAMS, scope: "All" });

    expect(result).toEqual(PAGE);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(POLICY_DESCRIPTIONS_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2021-01-01-preview");
    expect(calls[0]?.url.searchParams.get("scope")).toBe("All");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("omits undefined optional query parameters and honours apiVersion overrides", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, apiVersion: "custom-version" });
    await client.policyDescriptionListByService(BASE_PARAMS);

    expect(calls[0]?.url.searchParams.has("scope")).toBe(false);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("custom-version");
  });

  test("resolves a function access token lazily on each request", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.policyDescriptionListByService(BASE_PARAMS);
    await client.policyDescriptionListByService(BASE_PARAMS);

    expect(calls.map((call) => call.headers.get("Authorization"))).toEqual([
      "Bearer token-1",
      "Bearer token-2",
    ]);
    expect(refreshes).toBe(2);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" })
        : json(PAGE)
    );
    const client = new ApiManagementClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.policyDescriptionListByService(BASE_PARAMS);

    expect(result).toEqual(PAGE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new ApiManagementClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.policyDescriptionListByService(BASE_PARAMS).catch((err: unknown) => err);

    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new ApiManagementClient({ fetch, maxRetries: 3 });

    await expect(client.policyDescriptionListByService(BASE_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ApiManagementClient({ fetch, maxRetries: 0 });

    await expect(client.policyDescriptionListByService(BASE_PARAMS)).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("blocks path traversal, missing path parameters and non-http base URLs", () => {
    const client = new ApiManagementClient();
    const template = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}";
    expect(() =>
      client.buildUrl(template, { subscriptionId: "sub-123", resourceGroupName: "../other" })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(template, { subscriptionId: "sub-123" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new ApiManagementClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl(template, { subscriptionId: "a", resourceGroupName: "b" })).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json(PAGE));
    const client = new ApiManagementClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });

    await expect(client.policyDescriptionListByService(BASE_PARAMS)).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with a strict Zod schema", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyDescriptions",
    ]);
    expect(MCP_TOOLS[0]?.operationId).toBe("PolicyDescription_ListByService");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("policy_description_list_by_service handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const tools = createMcpTools(new ApiManagementClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policy_description_list_by_service");
    if (!tool) {
      throw new Error("policy_description_list_by_service tool missing");
    }

    const result = await tool.handler({ ...BASE_PARAMS, scope: "Tenant" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PAGE));
    expect(calls[0]?.url.pathname).toBe(POLICY_DESCRIPTIONS_PATH);
    expect(calls[0]?.url.searchParams.get("scope")).toBe("Tenant");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new ApiManagementClient({ fetch, maxRetries: 0 }));

    const invalid = await server.callTool("policy_description_list_by_service", {
      ...BASE_PARAMS,
      serviceName: "bad name!",
    });
    expect(invalid.isError).toBe(true);

    const wrongEnum = await server.callTool("policy_description_list_by_service", {
      ...BASE_PARAMS,
      scope: "Everything",
    });
    expect(wrongEnum.isError).toBe(true);

    const failure = await server.callTool("policy_description_list_by_service", BASE_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(
      new ApiManagementClient({ fetch: mockFetch(() => json({ value: [] })).fetch })
    );
    const result = await server.callTool("does_not_exist", {});

    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.tools).toHaveLength(1);
    expect(server.name).toBe(
      "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-01-15"
    );
    expect(server.version).toBe("0.0.1");
  });
});
