import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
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

const SUB = "00000000-0000-0000-0000-000000000000";
const RESOURCE_URI = "/subscriptions/sub1/resourceGroups/rg1/providers/Microsoft.Compute/virtualMachines/vm1";

describe("SDK endpoint manifest", () => {
  test("covers all 15 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(15);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "PUT", "POST", "DELETE"]).toContain(endpoint.method);
    }
    expect(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)).toContain(
      "GET /{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}"
    );
  });
});

describe("OrchidClient", () => {
  test("listMetadata sends api-version and decodes the payload", async () => {
    const payload = { value: [{ id: "/providers/Microsoft.Advisor/metadata/types", name: "types" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(client.listMetadata()).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Advisor/metadata");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listRecommendations forwards $filter, $top and $skipToken", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: SUB });
    await client.listRecommendations({ filter: "Category eq 'Cost'", top: 10, skipToken: "abc" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Advisor/recommendations`);
    expect(url.searchParams.get("$filter")).toBe("Category eq 'Cost'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skipToken")).toBe("abc");
  });

  test("createConfigurationInSubscription PUTs the JSON body", async () => {
    const body = { properties: { exclude: true, lowCpuThreshold: "5" } };
    const { fetch, calls } = mockFetch(() => json({ id: "config", name: "default" }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.createConfigurationInSubscription("default", body);
    expect(result.name).toBe("default");
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Advisor/configurations/default`
    );
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("suppression helpers address the resource-scoped path", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/suppressions/s1") ? json({ name: "s1", properties: { ttl: "7.00:00:00" } }) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const created = await client.createSuppression(RESOURCE_URI, "rec1", "s1", { properties: { ttl: "7.00:00:00" } });
    expect(created.name).toBe("s1");
    await client.deleteSuppression(RESOURCE_URI, "rec1", "s1");
    const expectedPath = `${RESOURCE_URI}/providers/Microsoft.Advisor/recommendations/rec1/suppressions/s1`;
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(expectedPath);
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("generateRecommendations accepts 202 and getGenerateStatus accepts 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 202 }) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.generateRecommendations()).resolves.toBeUndefined();
    await expect(client.getGenerateStatus("op-guid")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Advisor/generateRecommendations/op-guid`
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listMetadata().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.listOperations()).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(broken.listMetadata()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe base urls and missing subscription ids", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers/Microsoft.Advisor/metadata")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.listRecommendations()).toThrow("subscriptionId");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("metadata_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "types" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "recommendation_metadata_get");
    if (!tool) {
      throw new Error("recommendation_metadata_get tool missing");
    }
    const result = await tool.handler({ name: "types" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: "types" }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/providers/Microsoft.Advisor/metadata/types");
  });

  test("suppressions_create handler validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("suppressions_create", { resourceUri: RESOURCE_URI });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("suppressions_create", {
      resourceUri: RESOURCE_URI,
      recommendationId: "rec1",
      name: "s1",
      body: { properties: { ttl: "1.00:00:00" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
