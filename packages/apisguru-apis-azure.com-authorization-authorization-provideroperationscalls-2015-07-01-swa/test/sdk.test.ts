import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import {
  API_VERSION,
  AuthorizationApiError,
  AuthorizationProviderOperationsClient,
  SDK_ENDPOINTS,
  buildUrl,
} from "../src/client";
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

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): AuthorizationProviderOperationsClient {
  return new AuthorizationProviderOperationsClient({
    baseUrl: "https://management.azure.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const providerMetadata = {
  displayName: "Microsoft Authorization",
  id: "/providers/Microsoft.Authorization",
  name: "Microsoft.Authorization",
  type: "Provider",
  operations: [{ name: "Microsoft.Authorization/roleAssignments/read", displayName: "Read role assignments" }],
  resourceTypes: [{ name: "roleAssignments", displayName: "Role assignments", operations: [] }],
};

describe("AuthorizationProviderOperationsClient", () => {
  test("listProviderOperationsMetadata issues a bearer-authenticated GET with api-version", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [providerMetadata], nextLink: undefined }));
    const client = makeClient(fetch);
    const result = await client.listProviderOperationsMetadata();
    expect(result.value).toHaveLength(1);
    expect(result.value?.[0]?.name).toBe("Microsoft.Authorization");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://management.azure.com/providers/Microsoft.Authorization/providerOperations?api-version=2015-07-01"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("getProviderOperationsMetadata interpolates the namespace and forwards $expand", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, providerMetadata));
    const client = makeClient(fetch);
    const result = await client.getProviderOperationsMetadata("Microsoft.Authorization", {
      expand: "operations",
    });
    expect(result.resourceTypes?.[0]?.name).toBe("roleAssignments");
    expect(calls[0]?.url).toBe(
      "https://management.azure.com/providers/Microsoft.Authorization/providerOperations/Microsoft.Authorization" +
        "?api-version=2015-07-01&%24expand=operations"
    );
  });

  test("honours a custom apiVersion query override", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [] }));
    const client = makeClient(fetch);
    await client.listProviderOperationsMetadata({ apiVersion: "2018-01-01-preview" });
    expect(calls[0]?.url).toContain("api-version=2018-01-01-preview");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, { value: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.listProviderOperationsMetadata();
    expect(result.value).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "rate limited" }, { "Retry-After": "0" })
        : jsonResponse(200, providerMetadata)
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const result = await client.getProviderOperationsMetadata("Microsoft.Authorization");
    expect(result.displayName).toBe("Microsoft Authorization");
    expect(calls).toHaveLength(2);
  });

  test("surfaces an AuthorizationApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: "NotFound", message: "Provider not found" } })
    );
    const client = makeClient(fetch);
    const err = await client.getProviderOperationsMetadata("Microsoft.Unknown").catch((caught: unknown) => caught);
    expect(err instanceof AuthorizationApiError).toBe(true);
    const apiError = err as AuthorizationApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Provider not found");
  });

  test("refreshes the access token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [] }));
    let counter = 0;
    const client = new AuthorizationProviderOperationsClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.listProviderOperationsMetadata();
    await client.listProviderOperationsMetadata();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("aborts an attempt that exceeds the configured timeout", async () => {
    const slowFetch = ((input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((resolve, reject) => {
        const signal = init?.signal;
        const timer = setTimeout(() => resolve(jsonResponse(200, { value: [] })), 200);
        signal?.addEventListener("abort", () => {
          clearTimeout(timer);
          reject(new Error(`aborted ${String(input)}`));
        });
      })) as typeof globalThis.fetch;
    const client = new AuthorizationProviderOperationsClient({
      fetch: slowFetch,
      maxRetries: 0,
      timeoutMs: 5,
    });
    const err = await client.listProviderOperationsMetadata().catch((caught: unknown) => caught);
    expect(err instanceof Error).toBe(true);
    expect((err as Error).message).toContain("aborted");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      "https://management.azure.com",
      "/providers/Microsoft.Authorization/providerOperations/{ns}",
      { ns: "Microsoft.Authorization" },
      { "api-version": API_VERSION, $expand: undefined }
    );
    expect(url).toBe(
      "https://management.azure.com/providers/Microsoft.Authorization/providerOperations/Microsoft.Authorization" +
        "?api-version=2015-07-01"
    );
  });

  test("rejects path traversal attempts", () => {
    expect(() =>
      buildUrl("https://management.azure.com", "/providers/{ns}", { ns: "../subscriptions" })
    ).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/providers")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://management.azure.com", "/providers/{ns}/operations")).toThrow(
      "Missing required path parameter: ns"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("https://management.azure.com", "/providers", undefined, { q: "a\r\nX-Injected: 1" });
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

  test("list_provider_operations_metadata handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [providerMetadata] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_provider_operations_metadata", {}, client);
    expect(result).toEqual({ value: [providerMetadata] });
    expect(calls[0]?.url).toBe(
      "https://management.azure.com/providers/Microsoft.Authorization/providerOperations?api-version=2015-07-01"
    );
  });

  test("get_provider_operations_metadata handler interpolates the namespace", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, providerMetadata));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "get_provider_operations_metadata",
      { resourceProviderNamespace: "Microsoft.Authorization", $expand: "resourceTypes" },
      client
    );
    expect(result).toEqual(providerMetadata);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://management.azure.com/providers/Microsoft.Authorization/providerOperations/Microsoft.Authorization" +
        "?api-version=2015-07-01&%24expand=resourceTypes"
    );
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_provider_operations_metadata");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ resourceProviderNamespace: "Microsoft.Authorization", extra: 1 }).success).toBe(
      false
    );
    expect(tool?.inputSchema.safeParse({ resourceProviderNamespace: "../etc" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ resourceProviderNamespace: "Microsoft.Authorization" }).success).toBe(true);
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

  test("package lives under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(
      here.endsWith(
        path.join(
          "packages",
          "apisguru-apis-azure.com-authorization-authorization-provideroperationscalls-2015-07-01-swa",
          "test"
        )
      )
    ).toBe(true);
  });
});
