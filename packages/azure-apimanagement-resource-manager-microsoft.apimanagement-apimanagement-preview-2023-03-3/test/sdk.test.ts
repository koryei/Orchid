import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type OutboundEnvironmentEndpointList,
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

const SUBSCRIPTION = "00000000-0000-0000-0000-000000000000";
const PARAMS = { subscriptionId: SUBSCRIPTION, resourceGroupName: "my-rg", serviceName: "my-apim" };

const PAYLOAD: OutboundEnvironmentEndpointList = {
  value: [
    {
      category: "Azure Storage",
      endpoints: [
        {
          domainName: "mystorage.blob.core.windows.net",
          endpointDetails: [{ port: 443, region: "eastus" }],
        },
      ],
    },
    { category: "Azure Active Directory", endpoints: [{ domainName: "login.microsoftonline.com" }] },
  ],
  nextLink: "https://management.azure.com/next",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/outboundNetworkDependenciesEndpoints`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listOutboundNetworkDependenciesEndpoints builds the ARM path and default api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(PAYLOAD));
    const client = new OrchidClient({ fetch });
    const result = await client.listOutboundNetworkDependenciesEndpoints(PARAMS);
    expect(result).toEqual(PAYLOAD);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/my-rg/providers/Microsoft.ApiManagement/service/my-apim/outboundNetworkDependenciesEndpoints`
    );
    expect(url.searchParams.get("api-version")).toBe("2023-03-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("forwards an explicit apiVersion and honours a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, baseUrl: "https://localhost.test/arm/" });
    const result = await client.listOutboundNetworkDependenciesEndpoints({
      ...PARAMS,
      apiVersion: "2024-05-01",
    });
    expect(result.value).toEqual([]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://localhost.test");
    expect(url.pathname.startsWith("/arm/subscriptions/")).toBe(true);
    expect(url.searchParams.get("api-version")).toBe("2024-05-01");
  });

  test("percent-encodes path segments to block path traversal", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.listOutboundNetworkDependenciesEndpoints({
      ...PARAMS,
      serviceName: "../../admin",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).not.toContain("/admin/");
    expect(url.pathname).toContain("..%2F..%2Fadmin");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "slow down" } }, 429, { "Retry-After": "0" }) : json(PAYLOAD)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOutboundNetworkDependenciesEndpoints(PARAMS)).resolves.toEqual(PAYLOAD);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const body = { error: { code: "ServiceUnavailable", message: "down" } };
    const { fetch, calls } = mockFetch(() => json(body, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOutboundNetworkDependenciesEndpoints(PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual(body);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listOutboundNetworkDependenciesEndpoints(PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOutboundNetworkDependenciesEndpoints(PARAMS)).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listOutboundNetworkDependenciesEndpoints(PARAMS, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(PAYLOAD));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.listOutboundNetworkDependenciesEndpoints(PARAMS)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/outboundNetworkDependenciesEndpoints`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_outbound_network_dependencies_endpoints handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(PAYLOAD));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_outbound_network_dependencies_endpoints");
    if (!tool) {
      throw new Error("list_outbound_network_dependencies_endpoints tool missing");
    }
    const result = await tool.handler(PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PAYLOAD));
    expect(calls).toHaveLength(1);
  });

  test("handler validates input and reports schema failures", async () => {
    const { fetch, calls } = mockFetch(() => json(PAYLOAD));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("list_outbound_network_dependencies_endpoints", {
      subscriptionId: SUBSCRIPTION,
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "InternalError" } }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("list_outbound_network_dependencies_endpoints", PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(PAYLOAD)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
