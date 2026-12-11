import { afterAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementClient,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  callTool,
  createMcpToolContext,
  listByServiceInputSchema,
} from "../src/index";

type Handler = (req: Request) => Response | Promise<Response>;

interface RecordedCall {
  method: string;
  authorization: string | null;
  accept: string | null;
}

interface MockServer {
  url: string;
  calls: RecordedCall[];
  stop: () => void;
}

const servers: MockServer[] = [];

function startServer(handler: Handler): MockServer {
  const calls: RecordedCall[] = [];
  const server = Bun.serve({
    port: 0,
    fetch: async (req) => {
      calls.push({
        method: req.method,
        authorization: req.headers.get("authorization"),
        accept: req.headers.get("accept"),
      });
      return handler(req);
    },
  });
  const mock: MockServer = {
    url: `http://127.0.0.1:${server.port}`,
    calls,
    stop: () => {
      server.stop(true);
    },
  };
  servers.push(mock);
  return mock;
}

afterAll(() => {
  for (const server of servers) server.stop();
});

const SERVICE_PATH =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/outboundNetworkDependenciesEndpoints";

const samplePayload = {
  value: [
    {
      category: "Azure Storage",
      endpoints: [{ domainName: "blob.core.windows.net", endpointDetails: [{ port: 443, region: "westus" }] }],
    },
  ],
  nextLink: "https://management.azure.com/next",
};

function fastClient(url: string): ApiManagementClient {
  return new ApiManagementClient({
    baseUrl: url,
    accessToken: "test-token",
    retry: { maxRetries: 2, baseDelayMs: 1, maxDelayMs: 5 },
  });
}

interface CapturedRequest {
  url: string;
  method: string;
  authorization: string | null;
}

function capturingFetch(captured: CapturedRequest[], body: unknown, status = 200): typeof fetch {
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    captured.push({
      url: String(input),
      method: init?.method ?? "GET",
      authorization: headers.get("authorization"),
    });
    return Response.json(body, { status });
  };
  return impl as unknown as typeof fetch;
}

describe("SDK client", () => {
  test("lists outbound network dependencies through a mock HTTP server", async () => {
    const mock = startServer(() => Response.json(samplePayload));
    const client = fastClient(mock.url);
    const result = await client.outboundNetworkDependenciesListByService({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "apim-1",
    });
    expect(result.value).toHaveLength(1);
    expect(result.value[0]?.category).toBe("Azure Storage");
    expect(mock.calls).toHaveLength(1);
    expect(mock.calls[0]?.method).toBe("GET");
    expect(mock.calls[0]?.authorization).toBe("Bearer test-token");
    expect(mock.calls[0]?.accept).toBe("application/json");
  });

  test("builds the exact OpenAPI path and api-version query", async () => {
    const captured: CapturedRequest[] = [];
    const client = new ApiManagementClient({
      baseUrl: "https://management.azure.com",
      fetchImpl: capturingFetch(captured, samplePayload),
    });
    await client.outboundNetworkDependenciesListByService({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "apim-1",
    });
    const first = captured[0];
    expect(first).toBeDefined();
    const url = new URL(String(first?.url));
    expect(url.pathname).toBe(SERVICE_PATH);
    expect(url.searchParams.get("api-version")).toBe("2023-05-01-preview");
    expect(first?.method).toBe("GET");
    expect(SDK_ENDPOINTS[0]?.path).toBe(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/outboundNetworkDependenciesEndpoints"
    );
  });

  test("retries on 429 honoring retry-after", async () => {
    let attempts = 0;
    const mock = startServer(() => {
      attempts += 1;
      if (attempts === 1) {
        return new Response("busy", { status: 429, headers: { "retry-after": "0" } });
      }
      return Response.json(samplePayload);
    });
    const client = fastClient(mock.url);
    const result = await client.outboundNetworkDependenciesListByService({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "apim-1",
    });
    expect(result.value).toHaveLength(1);
    expect(mock.calls).toHaveLength(2);
  });

  test("retries on 503 then surfaces ApiError when exhausted", async () => {
    const mock = startServer(() => new Response("unavailable", { status: 503 }));
    const client = fastClient(mock.url);
    let caught: unknown = null;
    try {
      await client.outboundNetworkDependenciesListByService({
        subscriptionId: "sub-1",
        resourceGroupName: "rg-1",
        serviceName: "apim-1",
      });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).status).toBe(503);
    expect(mock.calls).toHaveLength(3);
  });

  test("throws ApiError with parsed body on 400", async () => {
    const mock = startServer(() =>
      Response.json({ error: { code: "BadRequest", message: "invalid" } }, { status: 400 })
    );
    const client = fastClient(mock.url);
    let caught: unknown = null;
    try {
      await client.outboundNetworkDependenciesListByService({
        subscriptionId: "sub-1",
        resourceGroupName: "rg-1",
        serviceName: "apim-1",
      });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    const apiError = caught as ApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.body).toEqual({ error: { code: "BadRequest", message: "invalid" } });
  });

  test("rejects malformed JSON responses", async () => {
    const mock = startServer(() => new Response("{not json", { status: 200 }));
    const client = fastClient(mock.url);
    let caught: unknown = null;
    try {
      await client.outboundNetworkDependenciesListByService({
        subscriptionId: "sub-1",
        resourceGroupName: "rg-1",
        serviceName: "apim-1",
      });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
  });

  test("times out slow requests", async () => {
    const mock = startServer(async () => {
      await new Promise((resolve) => setTimeout(resolve, 200));
      return Response.json(samplePayload);
    });
    const client = new ApiManagementClient({ baseUrl: mock.url, timeoutMs: 20 });
    let caught: unknown = null;
    try {
      await client.outboundNetworkDependenciesListByService({
        subscriptionId: "sub-1",
        resourceGroupName: "rg-1",
        serviceName: "apim-1",
      });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Error);
  });

  test("encodes path segments defensively", async () => {
    const captured: CapturedRequest[] = [];
    const client = new ApiManagementClient({
      baseUrl: "https://management.azure.com",
      fetchImpl: capturingFetch(captured, { value: [] }),
    });
    await client.outboundNetworkDependenciesListByService({
      subscriptionId: "sub 1",
      resourceGroupName: "rg/1",
      serviceName: "apim-1",
    });
    const pathname = new URL(String(captured[0]?.url)).pathname;
    expect(pathname).toContain("sub%201");
    expect(pathname).toContain("rg%2F1");
  });

  test("rejects empty path parameters", async () => {
    const client = new ApiManagementClient({ baseUrl: "http://127.0.0.1:1" });
    let caught: unknown = null;
    try {
      await client.outboundNetworkDependenciesListByService({
        subscriptionId: "",
        resourceGroupName: "rg-1",
        serviceName: "apim-1",
      });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(TypeError);
  });
});

describe("MCP server", () => {
  test("exposes one tool covering the OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(1);
    const tool = MCP_TOOLS[0];
    expect(tool?.operationId).toBe("OutboundNetworkDependenciesEndpoints_ListByService");
    expect(tool?.method).toBe("GET");
    expect(
      tool?.inputSchema.safeParse({ subscriptionId: "s", resourceGroupName: "r", serviceName: "n" }).success
    ).toBe(true);
    expect(
      tool?.inputSchema.safeParse({ subscriptionId: "", resourceGroupName: "r", serviceName: "n" }).success
    ).toBe(false);
  });

  test("handler executes against the SDK client", async () => {
    const mock = startServer(() => Response.json(samplePayload));
    const context = createMcpToolContext({ baseUrl: mock.url });
    const result = await callTool(
      "outbound_network_dependencies_list_by_service",
      { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" },
      context
    );
    expect(result.nextLink).toBe("https://management.azure.com/next");
    expect(mock.calls).toHaveLength(1);
  });

  test("rejects invalid tool input and unknown tools", async () => {
    const context = createMcpToolContext({ baseUrl: "http://127.0.0.1:1" });
    let invalidCaught: unknown = null;
    try {
      await callTool("outbound_network_dependencies_list_by_service", { subscriptionId: "" }, context);
    } catch (error) {
      invalidCaught = error;
    }
    expect(invalidCaught).toBeInstanceOf(Error);
    let unknownCaught: unknown = null;
    try {
      await callTool("missing_tool", {}, context);
    } catch (error) {
      unknownCaught = error;
    }
    expect(String(unknownCaught)).toContain("unknown MCP tool");
    expect(
      listByServiceInputSchema.safeParse({ subscriptionId: "s", resourceGroupName: "r", serviceName: "n" }).success
    ).toBe(true);
  });
});
