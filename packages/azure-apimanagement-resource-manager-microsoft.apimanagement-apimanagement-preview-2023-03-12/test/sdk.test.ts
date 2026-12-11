import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { readFileSync } from "node:fs";
import { ApiManagementClient, ApiManagementError, SDK_ENDPOINTS, buildUrl } from "../src/client";
import type { NetworkStatusContract, NetworkStatusContractByLocation } from "../src/types";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

/** Transport that never resolves until the caller aborts the request. */
const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
  new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
  })) as typeof globalThis.fetch;

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): ApiManagementClient {
  return new ApiManagementClient({
    baseUrl: "https://management.azure.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const coords = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "rg-orchid",
  serviceName: "apim-orchid",
};

const networkStatus: NetworkStatusContract = {
  dnsServers: ["10.0.0.4", "10.0.0.5"],
  connectivityStatus: [
    {
      name: "orchidstore.blob.core.windows.net",
      status: "success",
      lastUpdated: "2024-01-01T00:00:00Z",
      lastStatusChange: "2024-01-01T00:00:00Z",
      resourceType: "BlobStorage",
      isOptional: false,
    },
  ],
};

const SERVICE_PATH = `/subscriptions/${coords.subscriptionId}/resourceGroups/${coords.resourceGroupName}/providers/Microsoft.ApiManagement/service/${coords.serviceName}/networkstatus`;

describe("ApiManagementClient", () => {
  test("listNetworkStatusByService issues an authenticated GET with api-version", async () => {
    const byLocation: NetworkStatusContractByLocation[] = [{ location: "West US", networkStatus }];
    const { fetch, calls } = mockTransport(() => jsonResponse(200, byLocation));
    const client = makeClient(fetch);
    const result = await client.listNetworkStatusByService(coords);
    expect(result).toEqual(byLocation);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`https://management.azure.com${SERVICE_PATH}?api-version=2023-03-01-preview`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("listNetworkStatusByLocation interpolates the location segment", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, networkStatus));
    const client = makeClient(fetch);
    const result = await client.listNetworkStatusByLocation(coords, "westus");
    expect(result.dnsServers).toEqual(["10.0.0.4", "10.0.0.5"]);
    expect(calls[0]?.url).toBe(
      `https://management.azure.com/subscriptions/${coords.subscriptionId}/resourceGroups/${coords.resourceGroupName}/providers/Microsoft.ApiManagement/service/${coords.serviceName}/locations/westus/networkstatus?api-version=2023-03-01-preview`
    );
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { code: "Unavailable" } }) : jsonResponse(200, [])
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.listNetworkStatusByService(coords);
    expect(result).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { error: { code: "TooManyRequests" } }, { "Retry-After": "0" })
        : jsonResponse(200, networkStatus)
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const result = await client.listNetworkStatusByLocation(coords, "eastus");
    expect(result.connectivityStatus).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("surfaces an ApiManagementError carrying status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: "ResourceNotFound", message: "Service not found" } })
    );
    const client = makeClient(fetch);
    const err = await client.listNetworkStatusByService(coords).catch((caught: unknown) => caught);
    expect(err instanceof ApiManagementError).toBe(true);
    const apiError = err as ApiManagementError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Service not found");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, []));
    let counter = 0;
    const client = new ApiManagementClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.listNetworkStatusByService(coords);
    await client.listNetworkStatusByService(coords);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("aborts a request that exceeds the timeout", async () => {
    const client = new ApiManagementClient({ fetch: hangingFetch, maxRetries: 0, timeoutMs: 5 });
    const err = await client.listNetworkStatusByService(coords).catch((caught: unknown) => caught);
    expect(err instanceof Error).toBe(true);
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      "https://management.azure.com",
      "/service/{serviceName}/networkstatus",
      { serviceName: "a b" },
      { "api-version": "2023-03-01-preview", top: undefined }
    );
    expect(url).toBe("https://management.azure.com/service/a%20b/networkstatus?api-version=2023-03-01-preview");
  });

  test("rejects path traversal attempts", () => {
    expect(() =>
      buildUrl("https://management.azure.com", "/service/{serviceName}", { serviceName: "../admin" })
    ).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/networkstatus")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://management.azure.com", "/service/{serviceName}/networkstatus")).toThrow(
      "Missing required path parameter: serviceName"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("https://management.azure.com", "/networkstatus", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("network_status_list_by_service handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, [{ location: "West US", networkStatus }]));
    const client = makeClient(fetch);
    const result = await callMcpTool("network_status_list_by_service", coords, client);
    expect(result).toEqual([{ location: "West US", networkStatus }]);
    expect(calls[0]?.url).toBe(`https://management.azure.com${SERVICE_PATH}?api-version=2023-03-01-preview`);
  });

  test("network_status_list_by_location handler forwards the location", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, networkStatus));
    const client = makeClient(fetch);
    const result = await callMcpTool("network_status_list_by_location", { ...coords, locationName: "westus" }, client);
    expect(result).toEqual(networkStatus);
    expect(calls[0]?.url).toContain("/locations/westus/networkstatus");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("network_status_list_by_service");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ ...coords, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse(coords).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ ...coords, subscriptionId: "bad id!" }).success).toBe(false);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PUT", "PATCH", "DELETE"]).toContain(ep.method);
    }
  });

  test("SDK_ENDPOINTS matches every operation of the validated OpenAPI spec", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const specPath = path.resolve(
      here,
      "..",
      "..",
      "..",
      "specs",
      "valid",
      "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-12.json"
    );
    const spec = JSON.parse(readFileSync(specPath, "utf8")) as {
      paths: Record<string, Record<string, { operationId?: string }>>;
    };
    const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
    const expected: string[] = [];
    for (const [p, ops] of Object.entries(spec.paths)) {
      for (const m of methods) {
        if (ops[m]) expected.push(`${m.toUpperCase()} ${p}`);
      }
    }
    expect(expected.length).toBeGreaterThan(0);
    expect(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`).sort()).toEqual(expected.sort());
  });
});
