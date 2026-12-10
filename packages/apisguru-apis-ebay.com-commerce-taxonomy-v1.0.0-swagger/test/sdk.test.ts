import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const baseTree = { categoryTreeId: "0", categoryTreeVersion: "126" };

const fullTree = {
  applicableMarketplaceIds: ["EBAY_US", "EBAY_CA"],
  categoryTreeId: "0",
  categoryTreeVersion: "126",
  rootCategoryNode: {
    category: { categoryId: "0", categoryName: "Root" },
    categoryTreeNodeLevel: 0,
    childCategoryTreeNodes: [
      {
        category: { categoryId: "11700", categoryName: "Home & Garden" },
        categoryTreeNodeLevel: 1,
        leafCategoryTreeNode: true,
        parentCategoryTreeNodeHref: "https://api.ebay.com/commerce/taxonomy/v1/category_tree/0",
      },
    ],
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(8);
    expect(SDK_ENDPOINTS[0]).toEqual({
      method: "GET",
      path: "/category_tree/{category_tree_id}",
      operationId: "getCategoryTree",
    });
    expect(SDK_ENDPOINTS.every((entry) => entry.method === "GET" && entry.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.path)).size).toBe(8);
  });
});

describe("OrchidClient", () => {
  test("getCategoryTree hits the documented path and decodes the tree", async () => {
    const { fetch, calls } = mockFetch(() => json(fullTree));
    const client = new OrchidClient({ fetch });
    const tree = await client.getCategoryTree("0");
    expect(tree.categoryTreeId).toBe("0");
    expect(tree.rootCategoryNode?.childCategoryTreeNodes?.[0]?.category?.categoryName).toBe("Home & Garden");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.ebay.com/commerce/taxonomy/v1/category_tree/0");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path and query parameters are encoded for subtree, suggestions and aspects", async () => {
    const { fetch, calls } = mockFetch(() => json({ categoryTreeId: "0" }));
    const client = createClient({ fetch });
    await client.getCategorySubtree("0", "6000");
    await client.getCategorySuggestions("0", "red running shoes");
    await client.fetchItemAspects("0");
    await client.getItemAspectsForCategory("0", "6000");
    expect(calls[0]?.url).toBe(
      "https://api.ebay.com/commerce/taxonomy/v1/category_tree/0/get_category_subtree?category_id=6000"
    );
    expect(calls[1]?.url).toBe(
      "https://api.ebay.com/commerce/taxonomy/v1/category_tree/0/get_category_suggestions?q=red+running+shoes"
    );
    expect(calls[2]?.url).toBe("https://api.ebay.com/commerce/taxonomy/v1/category_tree/0/fetch_item_aspects");
    expect(calls[3]?.url).toBe(
      "https://api.ebay.com/commerce/taxonomy/v1/category_tree/0/get_item_aspects_for_category?category_id=6000"
    );
  });

  test("getItemAspectsForCategory decodes aspect metadata", async () => {
    const payload = {
      aspects: [
        {
          localizedAspectName: "Color",
          aspectConstraint: { aspectRequired: true, aspectMode: "SELECTION_ONLY", aspectDataType: "STRING" },
          aspectValues: [{ localizedValue: "Red", valueConstraints: [{ applicableForLocalizedAspectName: "Size" }] }],
          relevanceIndicator: { searchCount: 42 },
        },
      ],
    };
    const { fetch } = mockFetch(() => json(payload));
    const metadata = await new OrchidClient({ fetch }).getItemAspectsForCategory("0", "6000");
    expect(metadata.aspects?.[0]?.localizedAspectName).toBe("Color");
    expect(metadata.aspects?.[0]?.aspectConstraint?.aspectRequired).toBe(true);
    expect(metadata.aspects?.[0]?.aspectValues?.[0]?.valueConstraints?.[0]?.applicableForLocalizedAspectName).toBe("Size");
    expect(metadata.aspects?.[0]?.relevanceIndicator?.searchCount).toBe(42);
  });

  test("getCompatibilityPropertyValues sends required query params and omits an undefined filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ compatibilityPropertyValues: [{ value: "Camry" }] }));
    const client = new OrchidClient({ fetch });
    const values = await client.getCompatibilityPropertyValues("100", "6016", "Trim");
    expect(values.compatibilityPropertyValues?.[0]?.value).toBe("Camry");
    expect(calls[0]?.url).toBe(
      "https://api.ebay.com/commerce/taxonomy/v1/category_tree/100/get_compatibility_property_values?category_id=6016&compatibility_property=Trim"
    );
    await client.getCompatibilityPropertyValues("100", "6016", "Trim", "Year:2018,Make:Toyota");
    expect(calls[1]?.url).toContain("filter=Year%3A2018%2CMake%3AToyota");
  });

  test("getDefaultCategoryTreeId sends the Accept-Language header and the access token", async () => {
    const { fetch, calls } = mockFetch(() => json(baseTree));
    const client = new OrchidClient({ fetch, accessToken: "app-token", headers: { "X-Trace-Id": "abc" } });
    const tree = await client.getDefaultCategoryTreeId("EBAY_CA", { acceptLanguage: "fr-CA" });
    expect(tree.categoryTreeVersion).toBe("126");
    expect(calls[0]?.url).toBe(
      "https://api.ebay.com/commerce/taxonomy/v1/get_default_category_tree_id?marketplace_id=EBAY_CA"
    );
    expect(calls[0]?.headers.get("Accept-Language")).toBe("fr-CA");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer app-token");
    expect(calls[0]?.headers.get("X-Trace-Id")).toBe("abc");
  });

  test("throws when a path parameter is missing", async () => {
    const { fetch } = mockFetch(() => json(baseTree));
    const client = new OrchidClient({ fetch });
    await expect(client.request("GET", "/category_tree/{category_tree_id}", { pathParams: {} })).rejects.toThrow(
      "Missing path parameter: category_tree_id"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(baseTree)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const tree = await client.getDefaultCategoryTreeId("EBAY_US");
    expect(tree.categoryTreeId).toBe("0");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getCategoryTree("0").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getCategoryTree("999")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getCategoryTree("0")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getCategoryTree("0", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("honours a per-call timeout override and a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json(baseTree));
    const client = new OrchidClient({ fetch, baseUrl: "https://sandbox.test/taxonomy/", timeoutMs: 1_000 });
    await client.getDefaultCategoryTreeId("EBAY_GB", { timeoutMs: 5_000 });
    expect(calls[0]?.url).toBe("https://sandbox.test/taxonomy/get_default_category_tree_id?marketplace_id=EBAY_GB");
  });

  test("rejects non-http base URLs and CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(baseTree));
    const client = new OrchidClient({ fetch, baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/get_default_category_tree_id")).toThrow("Unsupported protocol");
    const injected = new OrchidClient({ fetch, accessToken: "token\r\nX-Injected: 1", maxRetries: 0 });
    await expect(injected.getCategoryTree("0")).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(8);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(8);
  });

  test("get_category_tree handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json(fullTree));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_category_tree");
    if (!tool) {
      throw new Error("get_category_tree tool missing");
    }
    const result = await tool.handler({ categoryTreeId: "0" });
    expect(result.isError).toBeUndefined();
    const decoded = JSON.parse(result.content[0]?.text ?? "{}");
    expect(decoded.applicableMarketplaceIds).toEqual(["EBAY_US", "EBAY_CA"]);
    expect(calls).toHaveLength(1);
  });

  test("aspect and compatibility tool handlers forward parameters to the SDK", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("get_item_aspects_for_category")) {
        return json({ aspects: [{ localizedAspectName: "Brand" }] });
      }
      if (url.pathname.endsWith("get_compatibility_properties")) {
        return json({ compatibilityProperties: [{ name: "Trim", localizedName: "Trim" }] });
      }
      return json({ compatibilityPropertyValues: [{ value: "SE" }] });
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const aspects = await server.callTool("get_item_aspects_for_category", {
      categoryTreeId: "0",
      categoryId: "6000",
    });
    expect(aspects.isError).toBeUndefined();
    expect(JSON.parse(aspects.content[0]?.text ?? "{}").aspects[0].localizedAspectName).toBe("Brand");
    const props = await server.callTool("get_compatibility_properties", { categoryTreeId: "100", categoryId: "6016" });
    expect(props.isError).toBeUndefined();
    expect(JSON.parse(props.content[0]?.text ?? "{}").compatibilityProperties[0].name).toBe("Trim");
    const values = await server.callTool("get_compatibility_property_values", {
      categoryTreeId: "100",
      categoryId: "6016",
      compatibilityProperty: "Trim",
      filter: "Make:Toyota",
    });
    expect(values.isError).toBeUndefined();
    expect(calls[2]?.url).toContain("compatibility_property=Trim");
    expect(calls[2]?.url).toContain("filter=Make%3AToyota");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_category_tree", { categoryTreeId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_category_tree", { categoryTreeId: "0" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(baseTree)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});
