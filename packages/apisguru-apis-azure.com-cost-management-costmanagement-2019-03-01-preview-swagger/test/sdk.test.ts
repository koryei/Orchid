import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  ApiError,
  MCP_TOOLS,
  OrchidClient,
  SDK_ENDPOINTS,
  createMcpServer,
  encodePathParam,
  findEndpoint,
  sanitizeHeaderValue,
} from "../src/index";

interface RecordedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | null;
}

function mockFetch(
  respond: (request: RecordedRequest, attempt: number) => Response | Promise<Response>
): { fetch: (input: string | URL | Request, init?: RequestInit) => Promise<Response>; calls: RecordedRequest[] } {
  const calls: RecordedRequest[] = [];
  const fetchFn = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const request: RecordedRequest = {
      url,
      method: (init?.method ?? "GET").toUpperCase(),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    };
    calls.push(request);
    return respond(request, calls.length);
  };
  return { fetch: fetchFn, calls };
}

function jsonResponse(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) {
    return error;
  }
  throw new Error(`expected ApiError, received: ${String(error)}`);
}

function specEndpointKeys(): string[] {
  const specUrl = new URL(
    "../../../specs/valid/apisguru-apis-azure.com-cost-management-costmanagement-2019-03-01-preview-swagger.json",
    import.meta.url
  );
  const doc = JSON.parse(readFileSync(specUrl, "utf8")) as {
    paths?: Record<string, Record<string, unknown>>;
  };
  const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
  const keys: string[] = [];
  for (const [path, operations] of Object.entries(doc.paths ?? {})) {
    for (const method of methods) {
      if (operations[method] !== undefined) {
        keys.push(`${method.toUpperCase()} ${path}`);
      }
    }
  }
  return keys.sort();
}

describe("SDK endpoint manifest", () => {
  test("matches every (METHOD, path) of the OpenAPI document exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.slice().sort()).toEqual(specEndpointKeys());
    expect(keys).toContain("GET /providers/Microsoft.CostManagement/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.CostManagement/Query"
    );
    expect(keys).toContain(
      "PUT /providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.CostManagement/externalSubscriptions/{externalSubscriptionName}"
    );
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(endpoint.method).toBe(endpoint.method.toUpperCase());
    }
    expect(findEndpoint("get", "/providers/Microsoft.CostManagement/cloudConnectors")?.operationId).toBe(
      "CloudConnector_List"
    );
    expect(findEndpoint("GET", "/nope")).toBeUndefined();
  });
});

describe("OrchidClient", () => {
  test("performs a GET with the required api-version and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ value: [{ name: "Microsoft.CostManagement/Query" }] }));
    const client = new OrchidClient({ token: "token-123", fetch });
    const result = await client.request<{ value: { name: string }[] }>(
      "GET",
      "/providers/Microsoft.CostManagement/operations"
    );
    expect(result.value[0]!.name).toBe("Microsoft.CostManagement/Query");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]!.url);
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.CostManagement/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-03-01-preview");
    expect(calls[0]!.method).toBe("GET");
    expect(calls[0]!.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]!.headers.get("Accept")).toBe("application/json");
  });

  test("fills path parameters and sends a JSON body on POST", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ value: [] }));
    const client = new OrchidClient({ fetch });
    const reportConfig = { type: "Usage", timeframe: "MonthToDate" };
    await client.request(
      "POST",
      "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.CostManagement/Query",
      { path: { billingAccountId: "70664866" }, body: reportConfig }
    );
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]!.url);
    expect(url.pathname).toBe(
      "/providers/Microsoft.Billing/billingAccounts/70664866/providers/Microsoft.CostManagement/Query"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-03-01-preview");
    expect(calls[0]!.method).toBe("POST");
    expect(calls[0]!.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]!.body).toBe(JSON.stringify(reportConfig));
  });

  test("serializes array query parameters comma separated", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.request("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/dimensions", {
      path: { subscriptionId: "00000000-0000-0000-0000-000000000000" },
      query: { $top: 5, $expand: "properties/data", $filter: ["a", "b"], empty: "", missing: undefined },
    });
    const url = new URL(calls[0]!.url);
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$expand")).toBe("properties/data");
    expect(url.searchParams.get("$filter")).toBe("a,b");
    expect(url.searchParams.has("empty")).toBe(false);
    expect(url.searchParams.has("missing")).toBe(false);
  });

  test("retries on 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_request, attempt) =>
      attempt === 1
        ? jsonResponse({ message: "slow down" }, 429, { "Retry-After": "0" })
        : jsonResponse({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1 });
    const result = await client.request<{ value: unknown[] }>("GET", "/providers/Microsoft.CostManagement/operations");
    expect(result.value).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws ApiError with status and body on 404 without retrying", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, baseDelayMs: 1 });
    const error = toApiError(
      await client
        .request("GET", "/providers/Microsoft.CostManagement/externalSubscriptions/{externalSubscriptionName}", {
          path: { externalSubscriptionName: "aws-654321654321" },
        })
        .catch((e: unknown) => e)
    );
    expect(error.status).toBe(404);
    expect(error.body).toEqual({ error: { code: "NotFound" } });
    expect(calls).toHaveLength(1);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = toApiError(
      await client.request("GET", "/providers/Microsoft.CostManagement/cloudConnectors").catch((e: unknown) => e)
    );
    expect(error.status).toBe(503);
    expect(calls).toHaveLength(2);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.request("GET", "/providers/Microsoft.CostManagement/operations")).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchFn = (_input: string | URL | Request, init?: RequestInit): Promise<Response> =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchFn, maxRetries: 0 });
    await expect(
      client.request("GET", "/providers/Microsoft.CostManagement/operations", { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects traversal path parameters, CRLF headers and unsafe protocols", async () => {
    const { fetch } = mockFetch(() => jsonResponse({}));
    const client = new OrchidClient({ fetch });
    expect(() =>
      client.buildUrl("/providers/Microsoft.CostManagement/cloudConnectors/{connectorName}", {
        connectorName: "../admin",
      })
    ).toThrow(/Unsafe path parameter/);
    expect(() =>
      client.buildUrl("/providers/Microsoft.CostManagement/cloudConnectors/{connectorName}", {
        connectorName: "aws\\123",
      })
    ).toThrow(/Unsafe path parameter/);
    await expect(
      client.request("GET", "/providers/Microsoft.CostManagement/operations", { headers: { "X-Test": "a\r\nB: 1" } })
    ).rejects.toThrow(/CRLF/);
    await expect(
      client.request("GET", "/providers/Microsoft.CostManagement/operations", {
        path: { absent: "x" },
      })
    ).resolves.toEqual({});
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      /Unsupported protocol/
    );
    expect(() => sanitizeHeaderValue("ok")).not.toThrow();
    expect(encodePathParam("a b")).toBe("a%20b");
  });

  test("keeps slashes of composite path identifiers while encoding each segment", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.request(
      "PUT",
      "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.CostManagement/externalSubscriptions/{externalSubscriptionName}",
      { path: { managementGroupId: "XYZ", externalSubscriptionName: "aws-654321654321" } }
    );
    expect(new URL(calls[0]!.url).pathname).toBe(
      "/providers/Microsoft.Management/managementGroups/XYZ/providers/Microsoft.CostManagement/externalSubscriptions/aws-654321654321"
    );
    expect(calls[0]!.method).toBe("PUT");
  });

  test("delegates to a sub-path base URL with an overridden api-version", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ value: [] }));
    const client = new OrchidClient({ baseUrl: "https://api.example.test/v2", apiVersion: "2099-01-01", fetch });
    await client.request("GET", "/providers/Microsoft.CostManagement/externalBillingAccounts");
    const url = new URL(calls[0]!.url);
    expect(url.pathname).toBe("/v2/providers/Microsoft.CostManagement/externalBillingAccounts");
    expect(url.searchParams.get("api-version")).toBe("2099-01-01");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(mcpKeys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({ unknownField: 1 }).success).toBe(false);
      expect(tool.inputSchema.safeParse({}).success).toBe(true);
      expect(tool.inputSchema.safeParse({ path: { id: "x" }, query: { $top: 1 } }).success).toBe(true);
    }
  });

  test("handler calls the SDK and returns MCP text content", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ value: [{ name: "SubscriptionGuid" }] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const tool = server.tools.find((entry) => entry.name === "Dimensions_ListBySubscription");
    expect(tool).toBeDefined();
    const result = await tool!.handler({
      path: { subscriptionId: "sub-9" },
      query: { $top: 10, $expand: "properties/data" },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]!.type).toBe("text");
    expect(JSON.parse(result.content[0]!.text)).toEqual({ value: [{ name: "SubscriptionGuid" }] });
    const url = new URL(calls[0]!.url);
    expect(url.pathname).toBe("/subscriptions/sub-9/providers/Microsoft.CostManagement/dimensions");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$expand")).toBe("properties/data");
    expect(url.searchParams.get("api-version")).toBe("2019-03-01-preview");
  });

  test("handler reports missing path parameters, HTTP failures and unknown tools as isError", async () => {
    const { fetch } = mockFetch(() => jsonResponse({ error: { code: "InternalError" } }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 0 }));
    const missing = await server.callTool("ShowbackRule_GetBillingAccountId", {});
    expect(missing.isError).toBe(true);
    expect(missing.content[0]!.text).toContain("Missing required path parameter");

    const invalid = await server.callTool("ShowbackRule_GetBillingAccountId", { path: { billingAccountId: 1 }, extra: 1 });
    expect(invalid.isError).toBe(true);

    const failing = await server.callTool("ShowbackRule_GetBillingAccountId", {
      path: { billingAccountId: "100", ruleName: "testRule" },
    });
    expect(failing.isError).toBe(true);
    expect(failing.content[0]!.text).toContain("500");

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
