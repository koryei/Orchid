import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementClient,
  SDK_ENDPOINTS,
  createClient,
  expandPath,
} from "../src/client.js";
import {
  MCP_TOOLS,
  ProductListByTagsInput,
  createProductListByTagsTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
}

const SAMPLE = {
  value: [
    {
      id: "/subscriptions/s/resourceGroups/rg/providers/Microsoft.ApiManagement/service/svc/products/starter",
      tag: { id: "tag-1", name: "starter" },
      product: {
        id: "starter",
        name: "Starter",
        description: "Starter product",
        subscriptionRequired: true,
        approvalRequired: false,
        state: "published",
      },
    },
    {
      id: "/subscriptions/s/resourceGroups/rg/providers/Microsoft.ApiManagement/service/svc/products/unlimited",
      tag: { id: "tag-2", name: "unlimited" },
      product: {
        id: "unlimited",
        name: "Unlimited",
        description: "Unlimited product",
        subscriptionRequired: false,
        approvalRequired: true,
        state: "published",
      },
    },
  ],
  count: 2,
  nextLink:
    "https://management.azure.com/subscriptions/s/resourceGroups/rg/providers/Microsoft.ApiManagement/service/svc/productsByTags?api-version=2020-06-01-preview&$skip=2",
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

function makeFetch(responses: Response[]): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const BASE_PARAMS = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "orchid-rg",
  serviceName: "orchid-apim",
};

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover GET productsByTags", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.operationId).toBe("Product_ListByTags");
    expect(endpoint?.path).toContain("/productsByTags");

    const tool = MCP_TOOLS.find((entry) => entry.method === "GET" && entry.path === endpoint?.path);
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("product_list_by_tags")?.operationId).toBe("Product_ListByTags");
  });
});

describe("ApiManagementClient", () => {
  test("expands path parameters and sends OData query parameters", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, accessToken: "token-value" });
    const result = await client.productListByTags({
      ...BASE_PARAMS,
      filter: "name eq 'starter'",
      top: 10,
      skip: 5,
      includeNotTaggedProducts: true,
    });

    expect(result.count).toBe(2);
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${BASE_PARAMS.subscriptionId}/resourceGroups/${BASE_PARAMS.resourceGroupName}/providers/Microsoft.ApiManagement/service/${BASE_PARAMS.serviceName}/productsByTags`
    );
    expect(url.searchParams.get("$filter")).toBe("name eq 'starter'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("includeNotTaggedProducts")).toBe("true");
    expect(url.searchParams.get("api-version")).toBe("2020-06-01-preview");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(call?.headers.get("Accept")).toBe("application/json");
  });

  test("parses the TagResourceCollection payload", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = new ApiManagementClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test",
      apiVersion: "2020-06-01-preview",
    });
    const result = await client.productListByTags(BASE_PARAMS);

    expect(result.value?.length).toBe(2);
    expect(result.value?.[0]?.product?.name).toBe("Starter");
    expect(result.value?.[1]?.tag?.name).toBe("unlimited");
    expect(result.nextLink).toContain("$skip=2");
    expect(mock.calls[0]?.url).toStartWith("https://example.test/subscriptions/");
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.productListByTags(BASE_PARAMS);

    expect(result.count).toBe(2);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.productListByTags(BASE_PARAMS);

    expect(result.value?.length).toBe(2);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError with the Azure error message on 404 without retrying", async () => {
    const mock = makeFetch([
      jsonResponse({ code: "ResourceNotFound", message: "The service was not found." }, 404),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const failure = client.productListByTags(BASE_PARAMS);
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await expect(failure).rejects.toThrow("The service was not found.");
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response carries malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.productListByTags(BASE_PARAMS)).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects path traversal and CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.productListByTags({ ...BASE_PARAMS, serviceName: "../../secrets" })
    ).rejects.toThrow("Invalid path parameter");
    expect(mock.calls.length).toBe(0);

    const crlfClient = createClient({
      fetch: mock.fetch,
      headers: { "X-Trace": "value\r\nInjected: 1" },
    });
    await expect(crlfClient.productListByTags(BASE_PARAMS)).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("follows a nextLink page", async () => {
    const mock = makeFetch([jsonResponse({ value: [], count: 0 })]);
    const client = createClient({ fetch: mock.fetch });
    const page = await client.productListByTagsNextPage(SAMPLE.nextLink);

    expect(page.count).toBe(0);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("$skip")).toBe("2");
    expect(url.searchParams.get("api-version")).toBe("2020-06-01-preview");
  });

  test("expandPath rejects a template with missing parameters", () => {
    expect(() => expandPath("/a/{b}", {})).toThrow("Missing path parameter: b");
    expect(expandPath("/a/{b}", { b: "value" })).toBe("/a/value");
  });
});

describe("MCP tool handlers", () => {
  test("product_list_by_tags handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createProductListByTagsTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ ...BASE_PARAMS, top: 5 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.value?.[0]?.product?.description).toBe("Starter product");
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.pathname.endsWith("/productsByTags")).toBe(true);
  });

  test("product_list_by_tags schema rejects empty identifiers", () => {
    expect(ProductListByTagsInput.safeParse({ ...BASE_PARAMS, serviceName: "" }).success).toBe(
      false
    );
    expect(ProductListByTagsInput.safeParse({ ...BASE_PARAMS, subscriptionId: "" }).success).toBe(
      false
    );
  });

  test("product_list_by_tags schema rejects unknown properties and bad paging", () => {
    expect(ProductListByTagsInput.safeParse({ ...BASE_PARAMS, unexpected: true }).success).toBe(
      false
    );
    expect(ProductListByTagsInput.safeParse({ ...BASE_PARAMS, top: -1 }).success).toBe(false);
    expect(ProductListByTagsInput.safeParse({ ...BASE_PARAMS, skip: -2 }).success).toBe(false);
  });
});
