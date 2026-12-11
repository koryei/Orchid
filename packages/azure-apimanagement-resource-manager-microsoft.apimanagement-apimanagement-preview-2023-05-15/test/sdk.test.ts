import { afterEach, describe, expect, it } from "bun:test";
import {
  createClient,
  createMcpServer,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  SdkError,
  type ConnectivityCheckRequest,
  type SdkResponse,
} from "../src/index";

interface RecordedRequest {
  pathname: string;
  method: string;
  headers: Headers;
  search: URLSearchParams;
  body: string;
}

interface MockServer {
  baseUrl: string;
  requests: RecordedRequest[];
  stop: () => void;
}

type Responder = (request: RecordedRequest, attempt: number) => Response | Promise<Response>;

const startMockServer = (responder: Responder): MockServer => {
  const requests: RecordedRequest[] = [];
  const server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      const recorded: RecordedRequest = {
        pathname: url.pathname,
        method: request.method.toUpperCase(),
        headers: request.headers,
        search: url.searchParams,
        body: await request.text(),
      };
      requests.push(recorded);
      return responder(recorded, requests.length);
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    requests,
    stop: () => {
      server.stop(true);
    },
  };
};

const servers: MockServer[] = [];

const mockServer = (responder: Responder): MockServer => {
  const server = startMockServer(responder);
  servers.push(server);
  return server;
};

afterEach(() => {
  while (servers.length > 0) {
    servers.pop()?.stop();
  }
});

const json = (payload: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });

const connectivityPath = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

const requestBody: ConnectivityCheckRequest = {
  source: { region: "westus", serviceTag: "ApiManagement" },
  destination: { address: "10.0.0.1", port: 443 },
  protocol: "HTTPS",
  protocolConfiguration: {
    http: { method: "GET", path: "/health", validStatusCodes: [200, 204] },
    tls: { ignoreServerCertificateChain: false },
  },
  preferredIPVersion: "IPv4",
};

const expectedPath =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/connectivityCheck";

describe("SDK client", () => {
  it("exposes the connectivity check endpoint from the OpenAPI spec", () => {
    expect(SDK_ENDPOINTS).toHaveLength(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("POST");
    expect(endpoint?.operationId).toBe("PerformConnectivityCheckAsync");
    expect(endpoint?.path).toBe(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/connectivityCheck"
    );
  });

  it("posts a connectivity check to a live mock HTTP server and parses the response", async () => {
    const server = mockServer(() =>
      json({
        connectionStatus: "Connected",
        hops: [{ type: "Source", id: "0", address: "10.1.1.1" }],
        avgLatencyInMs: 12,
        probesSent: 2,
      })
    );
    const client = createClient({ baseUrl: server.baseUrl, token: "token-1" });
    const response = await client.PerformConnectivityCheckAsync({
      path: connectivityPath,
      body: requestBody,
    });

    expect(response.status).toBe(200);
    expect(response.ok).toBe(true);
    expect(response.data?.connectionStatus).toBe("Connected");
    expect(response.data?.hops?.[0]?.address).toBe("10.1.1.1");

    const recorded = server.requests[0];
    expect(recorded?.method).toBe("POST");
    expect(recorded?.pathname).toBe(expectedPath);
    expect(recorded?.search.get("api-version")).toBe("2023-05-01-preview");
    expect(recorded?.headers.get("authorization")).toBe("Bearer token-1");
    expect(recorded?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(recorded?.body ?? "{}")).toEqual(requestBody as unknown as Record<string, unknown>);
  });

  it("accepts a 202 long-running response and keeps the location header", async () => {
    const server = mockServer(
      () =>
        new Response("", {
          status: 202,
          headers: { location: "https://management.azure.com/operations/1" },
        })
    );
    const client = createClient({ baseUrl: server.baseUrl });
    const response = await client.PerformConnectivityCheckAsync({
      path: connectivityPath,
      body: requestBody,
    });
    expect(response.status).toBe(202);
    expect(response.ok).toBe(true);
    expect(response.data).toBeUndefined();
    expect(response.headers.get("location")).toBe("https://management.azure.com/operations/1");
  });

  it("retries a 429 response honoring Retry-After before succeeding", async () => {
    const server = mockServer((_request, attempt) =>
      attempt === 1
        ? json({ error: { code: "TooManyRequests" } }, 429, { "retry-after": "0" })
        : json({ connectionStatus: "Connected" })
    );
    const client = createClient({ baseUrl: server.baseUrl, retryBaseMs: 1, maxRetries: 2 });
    const response = await client.PerformConnectivityCheckAsync({
      path: connectivityPath,
      body: requestBody,
    });
    expect(response.data?.connectionStatus).toBe("Connected");
    expect(server.requests).toHaveLength(2);
  });

  it("retries 503 responses and surfaces the failure once the budget is spent", async () => {
    const server = mockServer(() => json({ error: { code: "Unavailable" } }, 503));
    const client = createClient({ baseUrl: server.baseUrl, retryBaseMs: 1, maxRetries: 1 });
    let caught: unknown;
    try {
      await client.PerformConnectivityCheckAsync({ path: connectivityPath, body: requestBody });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(SdkError);
    expect((caught as SdkError).status).toBe(503);
    expect(server.requests).toHaveLength(2);
  });

  it("rejects a call with a missing path parameter before any HTTP request", async () => {
    const server = mockServer(() => json({}));
    const client = createClient({ baseUrl: server.baseUrl });
    let caught: unknown;
    try {
      await client.PerformConnectivityCheckAsync({
        path: { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "" },
        body: requestBody,
      });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(SdkError);
    expect((caught as SdkError).message).toContain('Missing path parameter "serviceName"');
    expect(server.requests).toHaveLength(0);
  });

  it("aborts requests that exceed the configured timeout", async () => {
    const server = mockServer(async () => {
      await new Promise((resolve) => setTimeout(resolve, 200));
      return json({});
    });
    const client = createClient({ baseUrl: server.baseUrl, timeoutMs: 5 });
    let caught: unknown;
    try {
      await client.PerformConnectivityCheckAsync({ path: connectivityPath, body: requestBody });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(SdkError);
    expect((caught as SdkError).message).toContain("timed out after 5ms");
  });
});

describe("MCP server", () => {
  it("exposes one tool per endpoint with a strict Zod schema and a handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const tool = MCP_TOOLS[0];
    expect(tool?.name).toBe("apimanagement_perform_connectivity_check_async");
    expect(tool?.method).toBe("POST");
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(tool?.inputSchema.safeParse({ path: connectivityPath }).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ path: connectivityPath, body: requestBody, extra: true }).success
    ).toBe(false);
  });

  it("runs the tool handler against a live mock HTTP server", async () => {
    const server = mockServer(() => json({ connectionStatus: "Connected", probesSent: 1 }));
    const mcp = createMcpServer({ baseUrl: server.baseUrl, token: "token-2" });
    const response: SdkResponse = await mcp.callTool(
      "apimanagement_perform_connectivity_check_async",
      {
        path: connectivityPath,
        query: { apiVersion: "2023-05-01-preview" },
        body: requestBody,
      }
    );
    expect(response.status).toBe(200);
    expect((response.data as { connectionStatus?: string }).connectionStatus).toBe("Connected");
    const recorded = server.requests[0];
    expect(recorded?.pathname).toBe(expectedPath);
    expect(recorded?.search.get("api-version")).toBe("2023-05-01-preview");
    expect(recorded?.headers.get("authorization")).toBe("Bearer token-2");
  });

  it("rejects unknown tools and malformed tool input", async () => {
    const server = mockServer(() => json({}));
    const mcp = createMcpServer({ baseUrl: server.baseUrl });
    let caught: unknown;
    try {
      await mcp.callTool("does_not_exist", {});
    } catch (error) {
      caught = error;
    }
    expect((caught as Error).message).toContain("Unknown MCP tool");

    let invalid: unknown;
    try {
      await mcp.callTool("apimanagement_perform_connectivity_check_async", {
        path: connectivityPath,
        body: { destination: { address: "10.0.0.1", port: 70000 } },
      });
    } catch (error) {
      invalid = error;
    }
    expect(invalid).toBeDefined();

    let missingBody: unknown;
    try {
      await mcp.callTool("apimanagement_perform_connectivity_check_async", {
        path: connectivityPath,
      });
    } catch (error) {
      missingBody = error;
    }
    expect(missingBody).toBeDefined();
    expect(server.requests).toHaveLength(0);
  });

  it("lists tool metadata for MCP discovery", () => {
    const mcp = createMcpServer();
    const listed = mcp.listTools();
    expect(listed).toHaveLength(1);
    expect(listed[0]?.name).toBe("apimanagement_perform_connectivity_check_async");
    expect(listed[0]?.description).toContain("connectivity check");
    expect(mcp.tools).toHaveLength(1);
  });
});
