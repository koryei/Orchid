import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementOutboundNetworkClient,
  OUTBOUND_DEPENDENCIES_PATH,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext, listTools } from "../src/mcp.js";

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

const SERVICE = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "rg-apim",
  serviceName: "contoso-apim",
};

const ENDPOINT_PATH = `/subscriptions/${SERVICE.subscriptionId}/resourceGroups/${SERVICE.resourceGroupName}/providers/Microsoft.ApiManagement/service/${SERVICE.serviceName}/outboundNetworkDependenciesEndpoints`;

const SAMPLE_PAYLOAD = {
  value: [
    {
      category: "Azure Storage",
      endpoints: [
        {
          domainName: "contoso.blob.core.windows.net",
          endpointDetails: [{ port: 443, region: "eastus" }],
        },
      ],
    },
    {
      category: "Azure Active Directory",
      endpoints: [
        { domainName: "login.microsoftonline.com", endpointDetails: [{ port: 443, region: "eastus" }] },
      ],
    },
  ],
  nextLink: "https://management.azure.com/next",
};

function mockFetch(responses: MockResponse[]): { fetch: FetchLike; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({ url: input, method: init?.method ?? "GET", headers: new Headers(init?.headers) });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(next.body ?? "", {
      status: next.status ?? 200,
      headers: next.headers ?? { "content-type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

describe("SDK endpoint manifest", () => {
  test("declares the single documented operation with a unique key", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.path).toBe(OUTBOUND_DEPENDENCIES_PATH);
    expect(endpoint?.operationId).toBe("OutboundNetworkDependenciesEndpoints_ListByService");
  });
});

describe("ApiManagementOutboundNetworkClient", () => {
  test("lists outbound dependencies with path parameters and api-version", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify(SAMPLE_PAYLOAD) }]);
    const client = createClient({ baseUrl: "https://management.azure.test", fetch });
    const result = await client.outboundNetworkDependenciesEndpointsListByService(SERVICE);

    expect(result.value.length).toBe(2);
    expect(result.value[0]?.category).toBe("Azure Storage");
    expect(result.value[0]?.endpoints?.[0]?.domainName).toBe("contoso.blob.core.windows.net");
    expect(result.value[0]?.endpoints?.[0]?.endpointDetails?.[0]?.port).toBe(443);
    expect(result.nextLink).toBe("https://management.azure.com/next");

    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe(ENDPOINT_PATH);
    expect(url.searchParams.get("api-version")).toBe("2021-04-01-preview");
    expect(url.origin).toBe("https://management.azure.test");
  });

  test("falls back to constructor defaults for service parameters", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ value: [] }) }]);
    const client = new ApiManagementOutboundNetworkClient({
      baseUrl: "https://management.azure.test",
      fetch,
      ...SERVICE,
    });
    const result = await client.outboundNetworkDependenciesEndpointsListByService();
    expect(result.value).toEqual([]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ENDPOINT_PATH);
  });

  test("requires subscription, resource group and service name", async () => {
    const { fetch } = mockFetch([{ body: "{}" }]);
    const client = createClient({ baseUrl: "https://management.azure.test", fetch });
    await expect(client.outboundNetworkDependenciesEndpointsListByService()).rejects.toThrow(
      "subscriptionId, resourceGroupName and serviceName are required"
    );
  });

  test("sends the bearer token when an access token is configured", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ value: [] }) }]);
    const client = createClient({
      baseUrl: "https://management.azure.test",
      fetch,
      accessToken: "token-value",
      headers: { "x-ms-client-request-id": "abc" },
    });
    await client.outboundNetworkDependenciesEndpointsListByService(SERVICE);
    expect(calls[0]?.headers.get("authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("x-ms-client-request-id")).toBe("abc");
    expect(calls[0]?.headers.get("accept")).toBe("application/json");
  });

  test("retries a 429 response honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch([
      { status: 429, body: "{}", headers: { "retry-after": "0" } },
      { body: JSON.stringify(SAMPLE_PAYLOAD) },
    ]);
    const client = createClient({ baseUrl: "https://management.azure.test", fetch, baseDelayMs: 1 });
    const result = await client.outboundNetworkDependenciesEndpointsListByService(SERVICE);
    expect(result.value.length).toBe(2);
    expect(calls.length).toBe(2);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const { fetch } = mockFetch([
      { status: 404, body: JSON.stringify({ code: "NotFound", message: "service not found" }) },
    ]);
    const client = createClient({ baseUrl: "https://management.azure.test", fetch, baseDelayMs: 1 });
    const failure = client.outboundNetworkDependenciesEndpointsListByService(SERVICE);
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      expect((error as ApiError).status).toBe(404);
      expect((error as ApiError).body).toEqual({ code: "NotFound", message: "service not found" });
    }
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
    await expect(client.outboundNetworkDependenciesEndpointsListByService(SERVICE)).rejects.toThrow();
  });

  test("rejects path traversal and CRLF injection inputs", async () => {
    const { fetch } = mockFetch([{ body: "{}" }]);
    const params = { subscriptionId: "sub", resourceGroupName: "rg", serviceName: "svc" };
    expect(() =>
      buildUrl("https://management.azure.test", OUTBOUND_DEPENDENCIES_PATH, { ...params, subscriptionId: ".." })
    ).toThrow();
    expect(() =>
      buildUrl("https://management.azure.test", OUTBOUND_DEPENDENCIES_PATH, {
        ...params,
        resourceGroupName: "rg/other",
      })
    ).toThrow();
    expect(() =>
      buildUrl("https://management.azure.test", OUTBOUND_DEPENDENCIES_PATH, { ...params, serviceName: "a\r\nb" })
    ).toThrow();
    expect(() => buildUrl("ftp://management.azure.test", OUTBOUND_DEPENDENCIES_PATH, params)).toThrow();
    expect(() => createClient({ accessToken: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() =>
      createClient({ baseUrl: "https://management.azure.test", fetch, headers: { "X-Test": "a\nb" } })
    ).toThrow();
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
    expect(listTools().map((tool) => tool.name)).toEqual(MCP_TOOLS.map((tool) => tool.name));
  });

  test("invokes the SDK client through the tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify(SAMPLE_PAYLOAD) }]);
    const context = createToolContext({ baseUrl: "https://management.azure.test", fetch });
    const result = (await callTool(
      "apimanagement_outboundNetworkDependenciesEndpoints_ListByService",
      SERVICE,
      context
    )) as { value: unknown[] };
    expect(result.value.length).toBe(2);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ENDPOINT_PATH);
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({
      baseUrl: "https://management.azure.test",
      fetch: mockFetch([{ body: "{}" }]).fetch,
    });
    await expect(callTool("apimanagement_missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(
      callTool("apimanagement_outboundNetworkDependenciesEndpoints_ListByService", { ...SERVICE, extra: 1 }, context)
    ).rejects.toThrow();
    await expect(
      callTool(
        "apimanagement_outboundNetworkDependenciesEndpoints_ListByService",
        { ...SERVICE, serviceName: "" },
        context
      )
    ).rejects.toThrow();
  });
});
