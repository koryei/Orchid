import { describe, expect, test } from "bun:test";
import {
  ApiError,
  RecommendationsClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import { MCP_TOOLS, RecommendationsListInput, createTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const COLLECTION = {
  value: [
    {
      id: "/subscriptions/sub-1/providers/Microsoft.Web/recommendations/rule-1",
      name: "rule-1",
      type: "Microsoft.Web/recommendations",
      properties: {
        level: "Warning",
        channels: "Api",
        message: "Enable application insights",
        resourceScope: "WebSite",
      },
    },
  ],
  nextLink: "https://management.azure.com/next",
};

const RULE = {
  id: "/subscriptions/sub-1/providers/Microsoft.Web/recommendations/rule-1",
  name: "rule-1",
  properties: { level: "Critical", channels: "Notification", recommendationName: "rule-1" },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number): Response {
  return new Response(null, { status });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({ url: String(input), method: init?.method ?? "GET" });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 15 Recommendations operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(15);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/recommendations")).toBe(true);
    expect(keys.has("POST /subscriptions/{subscriptionId}/providers/Microsoft.Web/recommendations/reset")).toBe(true);
    expect(
      keys.has("POST /subscriptions/{subscriptionId}/providers/Microsoft.Web/recommendations/{name}/disable")
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/recommendationHistory"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{hostingEnvironmentName}/recommendations/{name}/disable"
      )
    ).toBe(true);
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("web_recommendations_list")?.operationId).toBe("Recommendations_List");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Web/recommendations/{name}/disable", {
        subscriptionId: "sub-1",
        name: "rule-1",
      })
    ).toBe("/subscriptions/sub-1/providers/Microsoft.Web/recommendations/rule-1/disable");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal and CRLF injection", () => {
    expect(sanitizePathParam("sub-1")).toBe("sub-1");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("RecommendationsClient", () => {
  test("list calls the subscription recommendations endpoint with api-version and query", async () => {
    const mock = makeFetch([jsonResponse(COLLECTION)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.list({ subscriptionId: "sub-1", featured: true, filter: "channel eq 'Api'" });

    expect(result.value[0]?.properties?.channels).toBe("Api");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Web/recommendations");
    expect(url.searchParams.get("api-version")).toBe("2018-02-01");
    expect(url.searchParams.get("featured")).toBe("true");
    expect(url.searchParams.get("$filter")).toBe("channel eq 'Api'");
  });

  test("resetAllFilters issues a POST and accepts 204", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.resetAllFilters({ subscriptionId: "sub-1" });

    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Web/recommendations/reset"
    );
  });

  test("disableRecommendationForSubscription posts to the rule disable path", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const client = createClient({ fetch: mock.fetch });
    await client.disableRecommendationForSubscription({ subscriptionId: "sub-1", name: "rule-1" });

    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Web/recommendations/rule-1/disable"
    );
  });

  test("listHistoryForHostingEnvironment forwards expiredOnly and $filter", async () => {
    const mock = makeFetch([jsonResponse(COLLECTION)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listHistoryForHostingEnvironment({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      hostingEnvironmentName: "env-1",
      expiredOnly: false,
      filter: "channel eq 'Notification'",
    });

    expect(result.nextLink).toBe("https://management.azure.com/next");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Web/hostingEnvironments/env-1/recommendationHistory"
    );
    expect(url.searchParams.get("expiredOnly")).toBe("false");
    expect(url.searchParams.get("$filter")).toBe("channel eq 'Notification'");
  });

  test("getRuleDetailsByHostingEnvironment encodes name path parameter", async () => {
    const mock = makeFetch([jsonResponse(RULE)]);
    const client = new RecommendationsClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.getRuleDetailsByHostingEnvironment({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      hostingEnvironmentName: "env-1",
      name: "rule-1",
      updateSeen: true,
      recommendationId: "guid-1",
    });

    expect(result.properties?.level).toBe("Critical");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Web/hostingEnvironments/env-1/recommendations/rule-1"
    );
    expect(url.searchParams.get("updateSeen")).toBe("true");
    expect(url.searchParams.get("recommendationId")).toBe("guid-1");
  });

  test("listRecommendedRulesForWebApp targets the site recommendations path", async () => {
    const mock = makeFetch([jsonResponse(COLLECTION)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listRecommendedRulesForWebApp({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      siteName: "site-1",
    });

    expect(result.value.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Web/sites/site-1/recommendations"
    );
  });

  test("disableAllForWebApp and resetAllFiltersForWebApp post to distinct paths", async () => {
    const mock = makeFetch([emptyResponse(204), emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    const scope = { subscriptionId: "sub-1", resourceGroupName: "rg-1", siteName: "site-1" };
    await client.disableAllForWebApp(scope);
    await client.resetAllFiltersForWebApp(scope);

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Web/sites/site-1/recommendations/disable"
    );
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Web/sites/site-1/recommendations/reset"
    );
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }), jsonResponse(RULE)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getRuleDetailsByWebApp({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      siteName: "site-1",
      name: "rule-1",
    });

    expect(result.properties?.channels).toBe("Notification");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.resetAllFilters({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.resetAllFilters({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.resetAllFilters({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.list({ subscriptionId: "" })).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.resetAllFilters({ subscriptionId: "sub-1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.resetAllFilters({ subscriptionId: "sub-1" })).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("web_recommendations_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(COLLECTION)]);
    const entry = createTools({ fetch: mock.fetch }).find((tool) => tool.name === "web_recommendations_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ subscriptionId: "sub-1", featured: false });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("featured")).toBe("false");
  });

  test("web_recommendations_disable_for_site handler posts and reports success", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const entry = createTools({ fetch: mock.fetch }).find(
      (tool) => tool.name === "web_recommendations_disable_for_site"
    );
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      siteName: "site-1",
      name: "rule-1",
    });
    expect(result).toEqual({ ok: true });
    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Web/sites/site-1/recommendations/rule-1/disable"
    );
  });

  test("web_recommendations_rule_details_for_web_app handler returns the rule", async () => {
    const mock = makeFetch([jsonResponse(RULE)]);
    const entry = createTools({ fetch: mock.fetch }).find(
      (tool) => tool.name === "web_recommendations_rule_details_for_web_app"
    );
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      siteName: "site-1",
      name: "rule-1",
    });
    expect(result).toEqual(RULE);
  });

  test("web_recommendations_disable_all_for_hosting_environment handler sends environmentName", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const entry = createTools({ fetch: mock.fetch }).find(
      (tool) => tool.name === "web_recommendations_disable_all_for_hosting_environment"
    );
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      hostingEnvironmentName: "env-1",
      environmentName: "env-1",
    });
    expect(result).toEqual({ ok: true });
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("environmentName")).toBe("env-1");
  });

  test("web_recommendations_history_for_web_app handler returns the collection", async () => {
    const mock = makeFetch([jsonResponse(COLLECTION)]);
    const entry = createTools({ fetch: mock.fetch }).find(
      (tool) => tool.name === "web_recommendations_history_for_web_app"
    );
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      siteName: "site-1",
      expiredOnly: true,
    });
    expect(result).toEqual(COLLECTION);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("expiredOnly")).toBe("true");
  });
});

describe("Zod schemas", () => {
  test("RecommendationsListInput rejects unknown properties", () => {
    expect(RecommendationsListInput.safeParse({ subscriptionId: "s", unexpected: true }).success).toBe(false);
  });

  test("RecommendationsListInput rejects an empty subscription id", () => {
    expect(RecommendationsListInput.safeParse({ subscriptionId: "" }).success).toBe(false);
    expect(RecommendationsListInput.safeParse({ subscriptionId: "sub-1" }).success).toBe(true);
  });
});
