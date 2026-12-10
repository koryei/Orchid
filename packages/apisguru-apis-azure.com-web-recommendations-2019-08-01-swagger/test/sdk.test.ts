import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  WebRecommendationsClient,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  HostingEnvironmentListInput,
  MCP_TOOLS,
  WebAppListInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const RECOMMENDATION = {
  id: "/subscriptions/sub-1/providers/Microsoft.Web/recommendations/rule-1",
  name: "rule-1",
  type: "Microsoft.Web/recommendations",
  properties: {
    actionName: "ScaleUp",
    categoryTags: ["Performance"],
    channels: "Notification",
    displayName: "Scale up your app",
    enabled: 1,
    level: "Warning",
    recommendationId: "00000000-0000-0000-0000-000000000000",
    ruleName: "rule-1",
    score: 1.5,
  },
};

const RULE = {
  id: "/subscriptions/sub-1/providers/Microsoft.Web/sites/site-1/recommendations/rule-1",
  name: "rule-1",
  type: "Microsoft.Web/sites/recommendations",
  properties: {
    actionName: "ScaleUp",
    channels: "All",
    description: "Detailed description",
    displayName: "Scale up your app",
    level: "Critical",
    recommendationName: "rule-1",
  },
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
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 15 recommendations operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(15);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/recommendations")).toBe(true);
    expect(keys.has("POST /subscriptions/{subscriptionId}/providers/Microsoft.Web/recommendations/reset")).toBe(true);
    expect(
      keys.has("POST /subscriptions/{subscriptionId}/providers/Microsoft.Web/recommendations/{name}/disable")
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{hostingEnvironmentName}/recommendationHistory"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/recommendations/{name}/disable"
      )
    ).toBe(true);
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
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
    expect(findTool("web_recommendations_list")?.path).toBe(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Web/recommendations"
    );
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Web/recommendations", {
        subscriptionId: "sub-1",
      })
    ).toBe("/subscriptions/sub-1/providers/Microsoft.Web/recommendations");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal and control characters", () => {
    expect(sanitizePathParam("rg-name")).toBe("rg-name");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("WebRecommendationsClient", () => {
  test("listSubscriptionRecommendations forwards featured and $filter", async () => {
    const mock = makeFetch([jsonResponse({ value: [RECOMMENDATION], nextLink: "next" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listSubscriptionRecommendations({
      subscriptionId: "sub-1",
      featured: true,
      filter: "channel eq 'Api'",
    });

    expect(result?.value[0]?.properties?.ruleName).toBe("rule-1");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Web/recommendations");
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
    expect(url.searchParams.get("featured")).toBe("true");
    expect(url.searchParams.get("$filter")).toBe("channel eq 'Api'");
  });

  test("resetAllFiltersForSubscription posts and accepts 204", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.resetAllFiltersForSubscription({ subscriptionId: "sub-1" });

    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Web/recommendations/reset"
    );
  });

  test("disableRecommendationForSubscription resolves a 200 with no body", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.disableRecommendationForSubscription({ subscriptionId: "sub-1", name: "rule-1" });

    expect(result).toBeUndefined();
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Web/recommendations/rule-1/disable"
    );
  });

  test("listHistoryForHostingEnvironment sends expiredOnly and $filter", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = new WebRecommendationsClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.listHistoryForHostingEnvironment({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      hostingEnvironmentName: "env-1",
      expiredOnly: false,
      filter: "channel eq 'Notification'",
    });

    expect(result?.value).toEqual([]);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Web/hostingEnvironments/env-1/recommendationHistory"
    );
    expect(url.searchParams.get("expiredOnly")).toBe("false");
    expect(url.searchParams.get("$filter")).toBe("channel eq 'Notification'");
  });

  test("listRecommendedRulesForHostingEnvironment returns the collection", async () => {
    const mock = makeFetch([jsonResponse({ value: [RECOMMENDATION] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listRecommendedRulesForHostingEnvironment({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      hostingEnvironmentName: "env-1",
    });

    expect(result?.value.length).toBe(1);
    expect(mock.calls[0]?.method).toBe("GET");
  });

  test("disableAllForHostingEnvironment sends environmentName as a query parameter", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.disableAllForHostingEnvironment({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      hostingEnvironmentName: "env-1",
      environmentName: "env-1",
    });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Web/hostingEnvironments/env-1/recommendations/disable"
    );
    expect(url.searchParams.get("environmentName")).toBe("env-1");
  });

  test("resetAllFiltersForHostingEnvironment posts to the reset path", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.resetAllFiltersForHostingEnvironment({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      hostingEnvironmentName: "env-1",
      environmentName: "env-1",
    });

    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Web/hostingEnvironments/env-1/recommendations/reset"
    );
  });

  test("getRuleDetailsByHostingEnvironment forwards updateSeen and recommendationId", async () => {
    const mock = makeFetch([jsonResponse(RULE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getRuleDetailsByHostingEnvironment({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      hostingEnvironmentName: "env-1",
      name: "rule-1",
      updateSeen: true,
      recommendationId: "rec-guid",
    });

    expect(result?.properties?.level).toBe("Critical");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("updateSeen")).toBe("true");
    expect(url.searchParams.get("recommendationId")).toBe("rec-guid");
  });

  test("disableRecommendationForHostingEnvironment posts with environmentName", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const client = createClient({ fetch: mock.fetch });
    await client.disableRecommendationForHostingEnvironment({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      hostingEnvironmentName: "env-1",
      name: "rule-1",
      environmentName: "env-1",
    });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Web/hostingEnvironments/env-1/recommendations/rule-1/disable"
    );
    expect(url.searchParams.get("environmentName")).toBe("env-1");
  });

  test("listHistoryForWebApp targets the site recommendationHistory path", async () => {
    const mock = makeFetch([jsonResponse({ value: [RECOMMENDATION] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listHistoryForWebApp({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      siteName: "site-1",
    });

    expect(result?.value.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Web/sites/site-1/recommendationHistory"
    );
  });

  test("listRecommendedRulesForWebApp forwards featured", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch });
    await client.listRecommendedRulesForWebApp({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      siteName: "site-1",
      featured: false,
    });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Web/sites/site-1/recommendations"
    );
    expect(url.searchParams.get("featured")).toBe("false");
  });

  test("disableAllForWebApp and resetAllFiltersForWebApp post to their paths", async () => {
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

  test("getRuleDetailsByWebApp returns the recommendation rule", async () => {
    const mock = makeFetch([jsonResponse(RULE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getRuleDetailsByWebApp({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      siteName: "site-1",
      name: "rule-1",
    });

    expect(result?.properties?.recommendationName).toBe("rule-1");
  });

  test("disableRecommendationForSite posts to the site rule disable path", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const client = createClient({ fetch: mock.fetch });
    await client.disableRecommendationForSite({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      siteName: "site-1",
      name: "rule-1",
    });

    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Web/sites/site-1/recommendations/rule-1/disable"
    );
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }), jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listSubscriptionRecommendations({ subscriptionId: "sub-1" });

    expect(result?.value).toEqual([]);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 until exhausted and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listSubscriptionRecommendations({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(
      ApiError
    );
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listSubscriptionRecommendations({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(
      ApiError
    );
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listSubscriptionRecommendations({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(
      ApiError
    );
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listSubscriptionRecommendations({ subscriptionId: "" })).rejects.toThrow(
      "subscriptionId is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listSubscriptionRecommendations({ subscriptionId: "sub-1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listSubscriptionRecommendations({ subscriptionId: "sub-1" })).rejects.toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP tool handlers", () => {
  test("web_recommendations_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ value: [RECOMMENDATION] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "web_recommendations_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ subscriptionId: "sub-1", featured: true });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("featured")).toBe("true");
  });

  test("web_recommendations_reset_all_filters handler reports reset", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "web_recommendations_reset_all_filters");
    expect(entry).toBeDefined();
    if (!entry) return;

    expect(await entry.handler({ subscriptionId: "sub-1" })).toEqual({ reset: true });
  });

  test("web_recommendations_disable_for_subscription handler reports disabled", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "web_recommendations_disable_for_subscription");
    expect(entry).toBeDefined();
    if (!entry) return;

    expect(await entry.handler({ subscriptionId: "sub-1", name: "rule-1" })).toEqual({ disabled: true });
  });

  test("web_recommendations_hosting_environment_history handler returns the collection", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "web_recommendations_hosting_environment_history");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      hostingEnvironmentName: "env-1",
    });
    expect(result).toEqual({ value: [] });
  });

  test("web_recommendations_hosting_environment_list handler returns recommendations", async () => {
    const mock = makeFetch([jsonResponse({ value: [RECOMMENDATION] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "web_recommendations_hosting_environment_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      hostingEnvironmentName: "env-1",
    });
    expect(result).toEqual({ value: [RECOMMENDATION] });
  });

  test("web_recommendations_hosting_environment_disable_all handler posts", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "web_recommendations_hosting_environment_disable_all");
    expect(entry).toBeDefined();
    if (!entry) return;

    await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      hostingEnvironmentName: "env-1",
      environmentName: "env-1",
    });
    expect(mock.calls[0]?.method).toBe("POST");
  });

  test("web_recommendations_hosting_environment_reset_all handler reports reset", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "web_recommendations_hosting_environment_reset_all");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      hostingEnvironmentName: "env-1",
      environmentName: "env-1",
    });
    expect(result).toEqual({ reset: true });
  });

  test("web_recommendations_hosting_environment_rule_details handler returns the rule", async () => {
    const mock = makeFetch([jsonResponse(RULE)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "web_recommendations_hosting_environment_rule_details");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      hostingEnvironmentName: "env-1",
      name: "rule-1",
    });
    expect(result).toEqual(RULE);
  });

  test("web_recommendations_hosting_environment_disable_rule handler reports disabled", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "web_recommendations_hosting_environment_disable_rule");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      hostingEnvironmentName: "env-1",
      name: "rule-1",
      environmentName: "env-1",
    });
    expect(result).toEqual({ disabled: true });
  });

  test("web_recommendations_web_app_history handler returns the collection", async () => {
    const mock = makeFetch([jsonResponse({ value: [RECOMMENDATION] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "web_recommendations_web_app_history");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      siteName: "site-1",
      expiredOnly: true,
    });
    expect(result).toEqual({ value: [RECOMMENDATION] });
  });

  test("web_recommendations_web_app_list handler forwards the filter", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "web_recommendations_web_app_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      siteName: "site-1",
      filter: "channel eq 'Api'",
    });
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("$filter")).toBe("channel eq 'Api'");
  });

  test("web_recommendations_web_app_disable_all handler posts", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "web_recommendations_web_app_disable_all");
    expect(entry).toBeDefined();
    if (!entry) return;

    expect(await entry.handler({ subscriptionId: "sub-1", resourceGroupName: "rg-1", siteName: "site-1" })).toEqual(
      { disabled: true }
    );
  });

  test("web_recommendations_web_app_reset_all handler reports reset", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "web_recommendations_web_app_reset_all");
    expect(entry).toBeDefined();
    if (!entry) return;

    expect(await entry.handler({ subscriptionId: "sub-1", resourceGroupName: "rg-1", siteName: "site-1" })).toEqual(
      { reset: true }
    );
  });

  test("web_recommendations_web_app_rule_details handler returns the rule", async () => {
    const mock = makeFetch([jsonResponse(RULE)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "web_recommendations_web_app_rule_details");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      siteName: "site-1",
      name: "rule-1",
      updateSeen: true,
    });
    expect(result).toEqual(RULE);
  });

  test("web_recommendations_site_disable_rule handler reports disabled", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "web_recommendations_site_disable_rule");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      siteName: "site-1",
      name: "rule-1",
    });
    expect(result).toEqual({ disabled: true });
  });
});

describe("Zod schemas", () => {
  test("WebAppListInput rejects unknown properties", () => {
    expect(
      WebAppListInput.safeParse({ subscriptionId: "s", resourceGroupName: "rg", siteName: "site", unexpected: 1 })
        .success
    ).toBe(false);
  });

  test("WebAppListInput rejects an empty site name", () => {
    expect(WebAppListInput.safeParse({ subscriptionId: "s", resourceGroupName: "rg", siteName: "" }).success).toBe(
      false
    );
  });

  test("HostingEnvironmentListInput accepts optional filters", () => {
    expect(
      HostingEnvironmentListInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        hostingEnvironmentName: "env",
        featured: true,
        filter: "channel eq 'Api'",
      }).success
    ).toBe(true);
  });
});
