import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SecurityPricingsClient,
  buildPath,
  createClient,
  normalizePricing,
  sanitizePathParam,
} from "../src/client.js";
import {
  MCP_TOOLS,
  PricingsCreateOrUpdateResourceGroupPricingInput,
  PricingsListInput,
  PricingsUpdateSubscriptionPricingInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const SUBSCRIPTION_ID = "20ff7fc3-e762-44dd-bd96-b71116dcdc23";

const PRICING = {
  id: `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Security/pricings/myRg`,
  name: "myRg",
  type: "Microsoft.Security/pricings",
  properties: { pricingTier: "Standard" },
};

const PRICING_LIST = { value: [PRICING], nextLink: "https://management.azure.com/next" };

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
    });
    return queue.shift() ?? jsonResponse({ error: { code: "Unexpected", message: "unexpected call" } }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 6 Security Pricings operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(6);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has(`GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/pricings`)).toBe(true);
    expect(
      keys.has(`GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/pricings/{pricingName}`)
    ).toBe(true);
    expect(
      keys.has(`PUT /subscriptions/{subscriptionId}/providers/Microsoft.Security/pricings/{pricingName}`)
    ).toBe(true);
    expect(
      keys.has(
        `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/pricings`
      )
    ).toBe(true);
    expect(
      keys.has(
        `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/pricings/{pricingName}`
      )
    ).toBe(true);
    expect(
      keys.has(
        `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/pricings/{pricingName}`
      )
    ).toBe(true);
    const operationIds = SDK_ENDPOINTS.map((entry) => entry.operationId);
    expect(operationIds).toContain("Pricings_List");
    expect(operationIds).toContain("Pricings_CreateOrUpdateResourceGroupPricing");
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("security_pricings_list")?.path).toBe(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Security/pricings"
    );
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Security/pricings/{pricingName}", {
        subscriptionId: "sub-1",
        pricingName: "default",
      })
    ).toBe("/subscriptions/sub-1/providers/Microsoft.Security/pricings/default");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal, CRLF and percent-encoded dots", () => {
    expect(sanitizePathParam("my-rg_1.0")).toBe("my-rg_1.0");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("back\\slash")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("normalizePricing", () => {
  test("keeps the pricing tier and drops unknown fields", () => {
    expect(normalizePricing({ properties: { pricingTier: "Free" } })).toEqual({
      properties: { pricingTier: "Free" },
    });
  });

  test("rejects a missing or unsupported pricing tier", () => {
    expect(() => normalizePricing({})).toThrow("pricingTier is required");
    expect(() => normalizePricing({ properties: { pricingTier: "Premium" as "Free" } })).toThrow(
      "Unsupported pricingTier"
    );
  });
});

describe("SecurityPricingsClient", () => {
  test("list calls the subscription pricings endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse(PRICING_LIST)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.list({ subscriptionId: SUBSCRIPTION_ID });

    expect(result.value[0]?.properties?.pricingTier).toBe("Standard");
    expect(result.nextLink).toBe("https://management.azure.com/next");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Security/pricings`);
    expect(url.searchParams.get("api-version")).toBe("2017-08-01-preview");
  });

  test("getSubscriptionPricing returns a single pricing configuration", async () => {
    const mock = makeFetch([jsonResponse(PRICING)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getSubscriptionPricing({ subscriptionId: SUBSCRIPTION_ID, pricingName: "myRg" });

    expect(result.name).toBe("myRg");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Security/pricings/myRg`
    );
  });

  test("updateSubscriptionPricing PUTs the normalized JSON body", async () => {
    const mock = makeFetch([jsonResponse(PRICING)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.updateSubscriptionPricing({
      subscriptionId: SUBSCRIPTION_ID,
      pricingName: "default",
      body: { id: "ignored-on-write", properties: { pricingTier: "Standard" } },
    });

    expect(result.properties?.pricingTier).toBe("Standard");
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      id: "ignored-on-write",
      properties: { pricingTier: "Standard" },
    });
  });

  test("listByResourceGroup targets the resource group scope", async () => {
    const mock = makeFetch([jsonResponse(PRICING_LIST)]);
    const client = new SecurityPricingsClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.listByResourceGroup({ subscriptionId: SUBSCRIPTION_ID, resourceGroupName: "myRg" });

    expect(result.value.length).toBe(1);
    expect(mock.calls[0]?.url).toStartWith(
      `https://example.test/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/myRg/providers/Microsoft.Security/pricings`
    );
  });

  test("getResourceGroupPricing encodes the pricing name", async () => {
    const mock = makeFetch([jsonResponse(PRICING)]);
    const client = createClient({ fetch: mock.fetch });
    await client.getResourceGroupPricing({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: "myRg",
      pricingName: "virtualMachines",
    });

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/myRg/providers/Microsoft.Security/pricings/virtualMachines`
    );
  });

  test("createOrUpdateResourceGroupPricing PUTs the pricing body", async () => {
    const mock = makeFetch([jsonResponse(PRICING)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdateResourceGroupPricing({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: "myRg",
      pricingName: "myRg",
      body: { properties: { pricingTier: "Free" } },
    });

    expect(result.id).toContain("Microsoft.Security/pricings");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ properties: { pricingTier: "Free" } }));
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }),
      jsonResponse(PRICING_LIST),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.list({ subscriptionId: SUBSCRIPTION_ID });

    expect(result.value.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: { code: "Unavailable" } }, 503),
      jsonResponse({ error: { code: "Unavailable" } }, 503),
      jsonResponse({ error: { code: "Unavailable" } }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.list({ subscriptionId: SUBSCRIPTION_ID })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: { code: "NotFound" } }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.getSubscriptionPricing({ subscriptionId: SUBSCRIPTION_ID, pricingName: "absent" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.list({ subscriptionId: SUBSCRIPTION_ID })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(PRICING_LIST)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.list({ subscriptionId: "" })).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(PRICING_LIST)]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.list({ subscriptionId: SUBSCRIPTION_ID })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse(PRICING_LIST)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.list({ subscriptionId: SUBSCRIPTION_ID })).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("security_pricings_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(PRICING_LIST)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "security_pricings_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ subscriptionId: SUBSCRIPTION_ID });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toEqual(PRICING_LIST);
    expect(mock.calls.length).toBe(1);
  });

  test("security_pricings_list handler rejects a malformed subscription id", async () => {
    const mock = makeFetch([jsonResponse(PRICING_LIST)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "security_pricings_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    await expect(entry.handler({ subscriptionId: "not-a-guid" })).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });

  test("security_pricings_update_subscription handler sends the pricing body", async () => {
    const mock = makeFetch([jsonResponse(PRICING)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "security_pricings_update_subscription");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: SUBSCRIPTION_ID,
      pricingName: "default",
      body: { properties: { pricingTier: "Standard" } },
    });
    expect(result).toEqual(PRICING);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("Standard");
  });

  test("security_pricings_get_resource_group handler returns the pricing configuration", async () => {
    const mock = makeFetch([jsonResponse(PRICING)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "security_pricings_get_resource_group");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: "myRg",
      pricingName: "myRg",
    });
    expect(result).toEqual(PRICING);
  });

  test("security_pricings_create_or_update_resource_group handler PUTs to the resource group scope", async () => {
    const mock = makeFetch([jsonResponse(PRICING)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "security_pricings_create_or_update_resource_group");
    expect(entry).toBeDefined();
    if (!entry) return;

    await entry.handler({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: "myRg",
      pricingName: "myRg",
      body: { properties: { pricingTier: "Free" } },
    });
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(new URL(call?.url ?? "").pathname).toContain(
      "/resourceGroups/myRg/providers/Microsoft.Security/pricings/myRg"
    );
  });

  test("security_pricings_get_subscription handler GETs the named pricing", async () => {
    const mock = makeFetch([jsonResponse(PRICING)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "security_pricings_get_subscription");
    expect(entry).toBeDefined();
    if (!entry) return;

    await entry.handler({ subscriptionId: SUBSCRIPTION_ID, pricingName: "myRg" });
    expect(mock.calls[0]?.method).toBe("GET");
  });

  test("security_pricings_list_by_resource_group handler lists the resource group scope", async () => {
    const mock = makeFetch([jsonResponse(PRICING_LIST)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "security_pricings_list_by_resource_group");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: SUBSCRIPTION_ID, resourceGroupName: "myRg" });
    expect(result).toEqual(PRICING_LIST);
  });
});

describe("Zod schemas", () => {
  test("PricingsListInput rejects unknown properties", () => {
    expect(PricingsListInput.safeParse({ subscriptionId: SUBSCRIPTION_ID, unexpected: true }).success).toBe(false);
  });

  test("PricingsListInput rejects an empty subscription id", () => {
    expect(PricingsListInput.safeParse({ subscriptionId: "" }).success).toBe(false);
  });

  test("PricingsUpdateSubscriptionPricingInput requires a pricing tier", () => {
    expect(
      PricingsUpdateSubscriptionPricingInput.safeParse({
        subscriptionId: SUBSCRIPTION_ID,
        pricingName: "default",
        body: { properties: {} },
      }).success
    ).toBe(false);
    expect(
      PricingsUpdateSubscriptionPricingInput.safeParse({
        subscriptionId: SUBSCRIPTION_ID,
        pricingName: "default",
        body: { properties: { pricingTier: "Standard" } },
      }).success
    ).toBe(true);
  });

  test("PricingsCreateOrUpdateResourceGroupPricingInput enforces the resource group pattern", () => {
    expect(
      PricingsCreateOrUpdateResourceGroupPricingInput.safeParse({
        subscriptionId: SUBSCRIPTION_ID,
        resourceGroupName: "bad/name",
        pricingName: "myRg",
        body: { properties: { pricingTier: "Free" } },
      }).success
    ).toBe(false);
    expect(
      PricingsCreateOrUpdateResourceGroupPricingInput.safeParse({
        subscriptionId: SUBSCRIPTION_ID,
        resourceGroupName: "myRg",
        pricingName: "myRg",
        body: { properties: { pricingTier: "Free" } },
      }).success
    ).toBe(true);
  });
});
