import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementTagResourcesClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import { MCP_TOOLS, TagResourceListByServiceInput, createTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  headers: Headers;
}

const TAG_RESOURCES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tagResources";

const RESOLVED_PATH =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/tagResources";

const SCOPE = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  serviceName: "apimService1",
};

const TAG_RESOURCE_COLLECTION = {
  value: [
    {
      properties: {
        operation: {
          id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/apis/apiId1/operations/opid1",
          name: "opid1",
          properties: {
            apiName: "api1",
            apiRevision: "1",
            description: "some operation",
            displayName: "apiop1",
            method: "GET",
            urlTemplate: "/op1",
          },
          type: "Microsoft.ApiManagement/service/apis/operations",
        },
        tag: {
          id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/tags/5600b59375ff190048020001",
          name: "5600b59375ff190048020001",
          properties: { displayName: "tag1" },
          type: "Microsoft.ApiManagement/service/tags",
        },
      },
    },
    {
      properties: {
        product: {
          id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/products/starter",
          name: "starter",
          properties: {
            approvalRequired: false,
            displayName: "Starter",
            state: "published",
            subscriptionRequired: true,
            subscriptionsLimit: 1,
            terms: "",
          },
          type: "Microsoft.ApiManagement/service/products",
        },
        tag: {
          id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/tags/5600b59375ff190048020002",
          name: "5600b59375ff190048020002",
          properties: { displayName: "tag2" },
          type: "Microsoft.ApiManagement/service/tags",
        },
      },
    },
  ],
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      headers: new Headers(init?.headers),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers the tagResources operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const entry = SDK_ENDPOINTS[0];
    expect(entry?.method).toBe("GET");
    expect(entry?.path).toBe(TAG_RESOURCES_PATH);
    expect(entry?.operationId).toBe("TagResource_ListByService");
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.operationId.length).toBeGreaterThan(0);
    }
    expect(findTool("apim_tag_resource_list_by_service")?.path).toBe(TAG_RESOURCES_PATH);
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(buildPath(TAG_RESOURCES_PATH, SCOPE)).toBe(RESOLVED_PATH);
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath(TAG_RESOURCES_PATH, { subscriptionId: "subid" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("sanitizePathParam blocks traversal, CRLF and encoded dots", () => {
    expect(sanitizePathParam("rg1")).toBe("rg1");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("ApiManagementTagResourcesClient", () => {
  test("listByService calls the tagResources endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse(TAG_RESOURCE_COLLECTION)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listByService(SCOPE);

    expect(result?.value?.length).toBe(2);
    expect(result?.value?.[0]?.properties?.tag?.properties?.displayName).toBe("tag1");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(RESOLVED_PATH);
    expect(url.searchParams.get("api-version")).toBe("2017-03-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
  });

  test("listByService forwards $filter, $top and $skip as query parameters", async () => {
    const mock = makeFetch([jsonResponse(TAG_RESOURCE_COLLECTION)]);
    const client = createClient({ fetch: mock.fetch });
    await client.listByService({ ...SCOPE, $filter: "name eq 'tag1'", $top: 10, $skip: 5 });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("name eq 'tag1'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
  });

  test("listByService rejects an out-of-range $top before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(TAG_RESOURCE_COLLECTION)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listByService({ ...SCOPE, $top: 0 })).rejects.toThrow("$top must be >= 1");
    expect(mock.calls.length).toBe(0);
  });

  test("listByService rejects a negative $skip before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(TAG_RESOURCE_COLLECTION)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listByService({ ...SCOPE, $skip: -1 })).rejects.toThrow("$skip must be >= 0");
    expect(mock.calls.length).toBe(0);
  });

  test("listByService rejects an empty subscriptionId before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(TAG_RESOURCE_COLLECTION)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listByService({ ...SCOPE, subscriptionId: "" })).rejects.toThrow(
      "subscriptionId is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("listByService rejects an invalid serviceName", async () => {
    const mock = makeFetch([jsonResponse(TAG_RESOURCE_COLLECTION)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listByService({ ...SCOPE, serviceName: "-bad name-" })).rejects.toThrow(
      "serviceName must match"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(TAG_RESOURCE_COLLECTION),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listByService(SCOPE);

    expect(result?.value?.length).toBe(2);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listByService(SCOPE)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 400 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "bad request" }, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listByService(SCOPE)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listByService(SCOPE)).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a CRLF header injection before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(TAG_RESOURCE_COLLECTION)]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listByService(SCOPE)).rejects.toThrow("Invalid CRLF sequence in x-test header value");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse(TAG_RESOURCE_COLLECTION)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listByService(SCOPE)).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("honours a custom baseUrl", async () => {
    const mock = makeFetch([jsonResponse(TAG_RESOURCE_COLLECTION)]);
    const client = new ApiManagementTagResourcesClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test",
    });
    await client.listByService(SCOPE);

    expect(mock.calls[0]?.url).toStartWith("https://example.test/subscriptions/subid");
  });
});

describe("MCP tool handlers", () => {
  test("apim_tag_resource_list_by_service handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(TAG_RESOURCE_COLLECTION)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "apim_tag_resource_list_by_service");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse(SCOPE);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(RESOLVED_PATH);
  });

  test("apim_tag_resource_list_by_service handler rejects invalid input", async () => {
    const mock = makeFetch([jsonResponse(TAG_RESOURCE_COLLECTION)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "apim_tag_resource_list_by_service");
    expect(entry).toBeDefined();
    if (!entry) return;

    await expect(entry.handler({ ...SCOPE, $top: -5 })).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });
});

describe("Zod schemas", () => {
  test("TagResourceListByServiceInput rejects unknown properties", () => {
    expect(TagResourceListByServiceInput.safeParse({ ...SCOPE, unexpected: true }).success).toBe(false);
  });

  test("TagResourceListByServiceInput rejects an empty subscriptionId", () => {
    expect(TagResourceListByServiceInput.safeParse({ ...SCOPE, subscriptionId: "" }).success).toBe(false);
  });

  test("TagResourceListByServiceInput rejects a non-integer $top", () => {
    expect(TagResourceListByServiceInput.safeParse({ ...SCOPE, $top: 1.5 }).success).toBe(false);
    expect(TagResourceListByServiceInput.safeParse({ ...SCOPE, $top: 5 }).success).toBe(true);
  });

  test("TagResourceListByServiceInput rejects an over-long serviceName", () => {
    expect(TagResourceListByServiceInput.safeParse({ ...SCOPE, serviceName: "a".repeat(51) }).success).toBe(
      false
    );
  });
});
