import { describe, expect, test } from "bun:test";
import {
  AdvisorClient,
  ApiError,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  MCP_TOOLS,
  RecommendationsListInput,
  SuppressionsCreateInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const RECOMMENDATION = {
  id: "/resourceUri/providers/Microsoft.Advisor/recommendations/recommendationId",
  name: "recommendationId",
  type: "Microsoft.Advisor/recommendations",
  properties: {
    category: "HighAvailability",
    impact: "Medium",
    impactedField: "Microsoft.Compute/availabilitySets",
    impactedValue: "armavset",
    lastUpdated: "2017-02-24T22:24:43.3216408Z",
    risk: "Warning",
    shortDescription: { problem: "Not fault tolerant", solution: "Add virtual machines" },
  },
};

const SUPPRESSION = {
  id: "/resourceUri/providers/Microsoft.Advisor/recommendations/recommendationId/suppressions/suppressionName1",
  name: "suppressionName1",
  type: "Microsoft.Advisor/suppressions",
  properties: { suppressionId: "suppressionId1", ttl: "7.00:00:00" },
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
  test("SDK_ENDPOINTS covers all 9 Advisor operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(9);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /providers/Microsoft.Advisor/operations")).toBe(true);
    expect(keys.has("POST /subscriptions/{subscriptionId}/providers/Microsoft.Advisor/generateRecommendations")).toBe(
      true
    );
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/providers/Microsoft.Advisor/generateRecommendations/{operationId}"
      )
    ).toBe(true);
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Advisor/recommendations")).toBe(true);
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Advisor/suppressions")).toBe(true);
    expect(keys.has("GET /{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}")).toBe(true);
    expect(
      keys.has("DELETE /{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}/suppressions/{name}")
    ).toBe(true);
    expect(
      keys.has("GET /{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}/suppressions/{name}")
    ).toBe(true);
    expect(
      keys.has("PUT /{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}/suppressions/{name}")
    ).toBe(true);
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
    expect(findTool("advisor_recommendations_list")?.path).toBe(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Advisor/recommendations"
    );
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Advisor/suppressions", {
      subscriptionId: "sub-1",
    })).toBe("/subscriptions/sub-1/providers/Microsoft.Advisor/suppressions");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal and keeps slashes between segments", () => {
    expect(sanitizePathParam("/subscriptions/abc/resourceGroups/rg")).toBe(
      "/subscriptions/abc/resourceGroups/rg"
    );
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("AdvisorClient", () => {
  test("listOperations calls the operations endpoint with api-version", async () => {
    const mock = makeFetch([
      jsonResponse({ value: [{ name: "Microsoft.Advisor/recommendations/read" }], nextLink: "next" }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listOperations();

    expect(result?.value?.[0]?.name).toBe("Microsoft.Advisor/recommendations/read");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Advisor/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-03-31");
  });

  test("generateRecommendations issues a POST and accepts a 202", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const client = createClient({ fetch: mock.fetch });
    await client.generateRecommendations({ subscriptionId: "sub-1" });

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Advisor/generateRecommendations");
    expect(url.searchParams.get("api-version")).toBe("2017-03-31");
  });

  test("getGenerateStatus resolves on 204 NoContent", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.getGenerateStatus({ subscriptionId: "sub-1", operationId: "op-guid" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Advisor/generateRecommendations/op-guid"
    );
  });

  test("listRecommendations forwards $filter, $top and $skipToken", async () => {
    const mock = makeFetch([jsonResponse({ value: [RECOMMENDATION] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listRecommendations({
      subscriptionId: "sub-1",
      filter: "Category eq 'Cost'",
      top: 10,
      skipToken: "token-1",
    });

    expect(result?.value?.[0]?.properties?.risk).toBe("Warning");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("Category eq 'Cost'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skipToken")).toBe("token-1");
  });

  test("listSuppressions returns an array of suppressions", async () => {
    const mock = makeFetch([jsonResponse([SUPPRESSION])]);
    const client = new AdvisorClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.listSuppressions({ subscriptionId: "sub-1" });

    expect(result?.length).toBe(1);
    expect(result?.[0]?.properties?.ttl).toBe("7.00:00:00");
    expect(mock.calls[0]?.url).toStartWith("https://example.test/subscriptions/sub-1/");
  });

  test("getRecommendation encodes the resourceUri segments", async () => {
    const mock = makeFetch([jsonResponse(RECOMMENDATION)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getRecommendation({
      resourceUri: "/subscriptions/sub-1/resourceGroups/rg",
      recommendationId: "rec-1",
    });

    expect(result?.name).toBe("recommendationId");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Advisor/recommendations/rec-1"
    );
  });

  test("getSuppression returns the suppression contract", async () => {
    const mock = makeFetch([jsonResponse(SUPPRESSION)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getSuppression({
      resourceUri: "/subscriptions/sub-1",
      recommendationId: "rec-1",
      name: "suppressionName1",
    });

    expect(result?.properties?.suppressionId).toBe("suppressionId1");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Advisor/recommendations/rec-1/suppressions/suppressionName1"
    );
  });

  test("createSuppression PUTs the JSON body", async () => {
    const mock = makeFetch([jsonResponse(SUPPRESSION)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createSuppression({
      resourceUri: "/subscriptions/sub-1",
      recommendationId: "rec-1",
      name: "suppressionName1",
      body: { properties: { ttl: "07:00:00:00" } },
    });

    expect(result?.name).toBe("suppressionName1");
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.body).toBe(JSON.stringify({ properties: { ttl: "07:00:00:00" } }));
  });

  test("deleteSuppression accepts 204 NoContent", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteSuppression({
      resourceUri: "/subscriptions/sub-1",
      recommendationId: "rec-1",
      name: "suppressionName1",
    });

    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse([SUPPRESSION]),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listSuppressions({ subscriptionId: "sub-1" });

    expect(result?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listSuppressions({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listOperations()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listOperations()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listSuppressions({ subscriptionId: "" })).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listOperations()).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("advisor_recommendations_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ value: [RECOMMENDATION] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "advisor_recommendations_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ subscriptionId: "sub-1", top: 5 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("$top")).toBe("5");
  });

  test("advisor_suppressions_create handler sends the suppression body", async () => {
    const mock = makeFetch([jsonResponse(SUPPRESSION)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "advisor_suppressions_create");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      resourceUri: "/subscriptions/sub-1",
      recommendationId: "rec-1",
      name: "suppressionName1",
      body: { properties: { ttl: "07:00:00:00" } },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("07:00:00:00");
  });

  test("advisor_suppressions_delete handler resolves a 204", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "advisor_suppressions_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      resourceUri: "/subscriptions/sub-1",
      recommendationId: "rec-1",
      name: "suppressionName1",
    });
    expect(result).toEqual({ deleted: true });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("advisor_suppressions_get handler returns the suppression contract", async () => {
    const mock = makeFetch([jsonResponse(SUPPRESSION)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "advisor_suppressions_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      resourceUri: "/subscriptions/sub-1",
      recommendationId: "rec-1",
      name: "suppressionName1",
    });
    expect(result).toEqual(SUPPRESSION);
  });

  test("advisor_recommendations_generate handler posts and reports acceptance", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "advisor_recommendations_generate");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "sub-1" });
    expect(result).toEqual({ accepted: true });
    expect(mock.calls[0]?.method).toBe("POST");
  });

  test("advisor_recommendations_generate_status handler resolves on 204", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "advisor_recommendations_generate_status");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "sub-1", operationId: "op-guid" });
    expect(result).toEqual({ completed: true });
  });

  test("advisor_operations_list handler returns the operation list", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "op" }] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "advisor_operations_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({});
    expect(result).toEqual({ value: [{ name: "op" }] });
  });

  test("advisor_recommendations_get handler returns the recommendation", async () => {
    const mock = makeFetch([jsonResponse(RECOMMENDATION)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "advisor_recommendations_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ resourceUri: "/subscriptions/sub-1", recommendationId: "rec-1" });
    expect(result).toEqual(RECOMMENDATION);
  });
});

describe("Zod schemas", () => {
  test("RecommendationsListInput rejects unknown properties", () => {
    expect(RecommendationsListInput.safeParse({ subscriptionId: "s", unexpected: true }).success).toBe(false);
  });

  test("RecommendationsListInput rejects an empty subscription id", () => {
    expect(RecommendationsListInput.safeParse({ subscriptionId: "" }).success).toBe(false);
  });

  test("SuppressionsCreateInput requires the body", () => {
    expect(
      SuppressionsCreateInput.safeParse({ resourceUri: "/r", recommendationId: "rec", name: "n" }).success
    ).toBe(false);
    expect(
      SuppressionsCreateInput.safeParse({
        resourceUri: "/r",
        recommendationId: "rec",
        name: "n",
        body: { properties: { ttl: "07:00:00:00" } },
      }).success
    ).toBe(true);
  });
});
