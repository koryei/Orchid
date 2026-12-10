import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  WebRecommendationsClient,
  createClient,
  type FetchLike,
  type RecommendationCollection,
  type RecommendationRule,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg1";
const SITE = "my-site";
const RULE = "rule-name";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/recommendations",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.Web/recommendations/reset",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.Web/recommendations/{name}/disable",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/recommendationHistory",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/recommendations",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/recommendations/disable",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/recommendations/reset",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/recommendations/{name}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/recommendations/{name}/disable",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("WebRecommendationsClient", () => {
  test("listRecommendations targets the management host with api-version and decodes JSON", async () => {
    const payload: RecommendationCollection = {
      value: [{ id: "/subscriptions/s1", name: "rule", properties: { level: "Warning" } }],
      nextLink: "next",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new WebRecommendationsClient({ fetch, token: "secret-token" });
    const result = await client.listRecommendations(SUBSCRIPTION, {
      featured: true,
      filter: "channels eq 'Api'",
    });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Web/recommendations`);
    expect(url.searchParams.get("api-version")).toBe("2016-03-01");
    expect(url.searchParams.get("featured")).toBe("true");
    expect(url.searchParams.get("$filter")).toBe("channels eq 'Api'");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("reset operations resolve on 204 and use POST without a body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch });
    await expect(client.resetAllFilters(SUBSCRIPTION)).resolves.toBeUndefined();
    await expect(
      client.resetAllFiltersForWebApp(SUBSCRIPTION, RESOURCE_GROUP, SITE)
    ).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST"]);
    expect(calls[0]?.body).toBeUndefined();
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Web/sites/${SITE}/recommendations/reset`
    );
    expect(new URL(calls[1]?.url ?? "").searchParams.get("api-version")).toBe("2016-03-01");
  });

  test("disable operations hit their exact paths", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new WebRecommendationsClient({ fetch });
    await client.disableRecommendationForSubscription(SUBSCRIPTION, RULE);
    await client.disableAllForWebApp(SUBSCRIPTION, RESOURCE_GROUP, SITE);
    await client.disableRecommendationForSite(SUBSCRIPTION, RESOURCE_GROUP, SITE, RULE);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Web/recommendations/${RULE}/disable`,
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Web/sites/${SITE}/recommendations/disable`,
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Web/sites/${SITE}/recommendations/${RULE}/disable`,
    ]);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
  });

  test("history and rule-details forward optional query parameters", async () => {
    const collection: RecommendationCollection = { value: [] };
    const rule: RecommendationRule = {
      id: "rule-1",
      name: RULE,
      properties: { level: "Critical" },
    };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(collection) : json(rule)
    );
    const client = createClient({ fetch });
    await client.listHistoryForWebApp(SUBSCRIPTION, RESOURCE_GROUP, SITE, { filter: "startTime eq X" });
    const details = await client.getRuleDetailsByWebApp(SUBSCRIPTION, RESOURCE_GROUP, SITE, RULE, {
      updateSeen: true,
      recommendationId: "rec-guid",
    });
    expect(details).toEqual(rule);
    const historyUrl = new URL(calls[0]?.url ?? "");
    expect(historyUrl.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Web/sites/${SITE}/recommendationHistory`
    );
    expect(historyUrl.searchParams.get("$filter")).toBe("startTime eq X");
    const detailsUrl = new URL(calls[1]?.url ?? "");
    expect(detailsUrl.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Web/sites/${SITE}/recommendations/${RULE}`
    );
    expect(detailsUrl.searchParams.get("updateSeen")).toBe("true");
    expect(detailsUrl.searchParams.get("recommendationId")).toBe("rec-guid");
  });

  test("listRecommendedRulesForWebApp forwards featured and filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listRecommendedRulesForWebApp(SUBSCRIPTION, RESOURCE_GROUP, SITE, {
      featured: false,
      filter: "channel eq 'Notification'",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("featured")).toBe("false");
    expect(url.searchParams.get("$filter")).toBe("channel eq 'Notification'");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload: RecommendationCollection = { value: [] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new WebRecommendationsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listRecommendations(SUBSCRIPTION)).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new WebRecommendationsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listRecommendations(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new WebRecommendationsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.getRuleDetailsByWebApp(SUBSCRIPTION, RESOURCE_GROUP, SITE, "..")
    ).rejects.toThrow("Path traversal segment rejected");

    const malformed = new WebRecommendationsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listRecommendations(SUBSCRIPTION)).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() => new WebRecommendationsClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("recommendations_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "rule" }] }));
    const tools = createMcpTools(new WebRecommendationsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "recommendations_list");
    if (!tool) {
      throw new Error("recommendations_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"rule"}]}');
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Web/recommendations`
    );
  });

  test("rule-details tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new WebRecommendationsClient({ fetch }));
    const invalid = await server.callTool("recommendations_get_rule_details_by_web_app", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      siteName: SITE,
      name: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("recommendations_get_rule_details_by_web_app", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      siteName: SITE,
      name: RULE,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("disable tools execute and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new WebRecommendationsClient({ fetch }));
    const result = await server.callTool("recommendations_disable_for_site", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      siteName: SITE,
      name: RULE,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Web/sites/${SITE}/recommendations/${RULE}/disable`
    );

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });
});
