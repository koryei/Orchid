import { describe, expect, test } from "bun:test";
import {
  AdvisorClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type SuppressionContract,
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
const RESOURCE_URI =
  "/subscriptions/11111111-2222-3333-4444-555555555555/resourceGroups/rg1/providers/Microsoft.Compute/virtualMachines/vm1";
const RECOMMENDATION_ID = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.Advisor/operations",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.Advisor/generateRecommendations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Advisor/generateRecommendations/{operationId}",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Advisor/recommendations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Advisor/suppressions",
      "GET /{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}",
      "DELETE /{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}/suppressions/{name}",
      "GET /{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}/suppressions/{name}",
      "PUT /{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}/suppressions/{name}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("AdvisorClient", () => {
  test("listOperations targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ name: "Microsoft.Advisor/recommendations/read" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new AdvisorClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Advisor/operations");
    expect(url.searchParams.get("api-version")).toBe("2016-07-12-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listRecommendations forwards $filter, $top and $skipToken", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listRecommendations(SUBSCRIPTION, { filter: "Category eq 'Cost'", top: 10, skipToken: "tok" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Advisor/recommendations`);
    expect(url.searchParams.get("$filter")).toBe("Category eq 'Cost'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skipToken")).toBe("tok");
    expect(url.searchParams.get("api-version")).toBe("2016-07-12-preview");
  });

  test("generateRecommendations returns 202 headers and status polling reports progress", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? new Response("", {
            status: 202,
            headers: {
              Location: `https://management.azure.com/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Advisor/generateRecommendations/op-1?api-version=2016-07-12-preview`,
              "Retry-After": "60",
            },
          })
        : new Response(null, { status: 204 })
    );
    const client = new AdvisorClient({ fetch });
    const accepted = await client.generateRecommendations(SUBSCRIPTION);
    expect(accepted.status).toBe(202);
    expect(accepted.retryAfter).toBe("60");
    expect(accepted.location?.includes("generateRecommendations/op-1")).toBe(true);
    expect(calls[0]?.method).toBe("POST");

    const status = await client.getGenerateRecommendationsStatus(SUBSCRIPTION, "op-1");
    expect(status).toBe("completed");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Advisor/generateRecommendations/op-1`
    );
  });

  test("getRecommendation keeps resourceUri as a multi-segment path", async () => {
    const recommendation = { id: "rec-1", name: "rec-1", type: "Microsoft.Advisor/recommendations" };
    const { fetch, calls } = mockFetch(() => json(recommendation));
    const client = new AdvisorClient({ fetch });
    const result = await client.getRecommendation(RESOURCE_URI, RECOMMENDATION_ID);
    expect(result).toEqual(recommendation);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${RESOURCE_URI}/providers/Microsoft.Advisor/recommendations/${RECOMMENDATION_ID}`);
  });

  test("createSuppression sends a JSON body and deleteSuppression resolves on 204", async () => {
    const body: SuppressionContract = { ttl: "07:00:00:00", suppressionId: "sup-1" };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(body) : new Response(null, { status: 204 })
    );
    const client = createClient({ fetch });
    const created = await client.createSuppression(RESOURCE_URI, RECOMMENDATION_ID, "supName", body);
    expect(created).toEqual(body);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);

    await expect(client.deleteSuppression(RESOURCE_URI, RECOMMENDATION_ID, "supName")).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const suppressions: SuppressionContract[] = [{ name: "supName", ttl: "07:00:00:00" }];
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(suppressions)
    );
    const client = new AdvisorClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listSuppressions(SUBSCRIPTION)).resolves.toEqual(suppressions);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new AdvisorClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listSuppressions(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new AdvisorClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getRecommendation("/subscriptions/../secrets", "rec")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new AdvisorClient({ fetch: mockFetch(() => new Response("{not-json")).fetch, maxRetries: 0 });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() => new AdvisorClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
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

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new AdvisorClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"op\"}]}");
  });

  test("recommendations_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new AdvisorClient({ fetch }));
    const invalid = await server.callTool("recommendations_get", { resourceUri: "", recommendationId: "rec" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("recommendations_get", {
      resourceUri: RESOURCE_URI,
      recommendationId: RECOMMENDATION_ID,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("suppressions_create tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ ttl: "07:00:00:00" }));
    const server = createMcpServer(new AdvisorClient({ fetch }));
    const result = await server.callTool("suppressions_create", {
      resourceUri: RESOURCE_URI,
      recommendationId: RECOMMENDATION_ID,
      name: "supName",
      body: { ttl: "07:00:00:00" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ ttl: "07:00:00:00" });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });
});
