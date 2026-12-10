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
const RESOURCE_URI =
  "/subscriptions/sub1/resourceGroups/rg1/providers/Microsoft.Compute/virtualMachines/vm1";

describe("SDK endpoint manifest", () => {
  test("covers all 12 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(12);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "PUT", "POST", "DELETE"]).toContain(endpoint.method);
    }
    expect(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)).toContain(
      "GET /{resourceUri}/providers/Microsoft.ResourceHealth/availabilityStatuses/current"
    );
  });
});

describe("OrchidClient", () => {
  test("listMetadata sends api-version and decodes the payload", async () => {
    const payload = { value: [{ id: "/providers/Microsoft.ResourceHealth/metadata/types", name: "types" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(client.listMetadata()).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.ResourceHealth/metadata");
    expect(url.searchParams.get("api-version")).toBe("2018-07-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listAvailabilityStatusesBySubscription forwards $filter and $expand", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: SUB });
    await client.listAvailabilityStatusesBySubscription({
      filter: "service eq 'Virtual Machines'",
      expand: "recommendedactions",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.ResourceHealth/availabilityStatuses`);
    expect(url.searchParams.get("$filter")).toBe("service eq 'Virtual Machines'");
    expect(url.searchParams.get("$expand")).toBe("recommendedactions");
  });

  test("listAvailabilityStatusesByResourceGroup encodes the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.listAvailabilityStatusesByResourceGroup({ resourceGroupName: "rg one" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg%20one/providers/Microsoft.ResourceHealth/availabilityStatuses`
    );
  });

  test("resource scoped helpers address the fully qualified resource path", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/current")
        ? json({ name: "current", properties: { availabilityState: "Available" } })
        : json({ value: [] })
    );
    const client = new OrchidClient({ fetch });
    const current = await client.getAvailabilityStatus(RESOURCE_URI);
    expect(current.properties?.availabilityState).toBe("Available");
    await client.listAvailabilityStatuses({ resourceUri: RESOURCE_URI });
    await client.listEventsByResource({ resourceUri: RESOURCE_URI, filter: "level eq 'Warning'" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${RESOURCE_URI}/providers/Microsoft.ResourceHealth/availabilityStatuses/current`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `${RESOURCE_URI}/providers/Microsoft.ResourceHealth/availabilityStatuses`
    );
    const eventsUrl = new URL(calls[2]?.url ?? "");
    expect(eventsUrl.pathname).toBe(`${RESOURCE_URI}/providers/Microsoft.ResourceHealth/events`);
    expect(eventsUrl.searchParams.get("$filter")).toBe("level eq 'Warning'");
  });

  test("getEmergingIssue encodes the issue name", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "default", properties: { statusBanners: [] } }));
    const client = new OrchidClient({ fetch });
    const issue = await client.getEmergingIssue("default");
    expect(issue.name).toBe("default");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.ResourceHealth/emergingIssues/default"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listMetadata().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.listOperations()).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(broken.listMetadata()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe base urls, traversal segments and missing subscription ids", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers/Microsoft.ResourceHealth/metadata")
    ).toThrow("Unsupported protocol");
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.listEventsBySubscription()).toThrow("subscriptionId");
    expect(() => client.listEventsByResource({ resourceUri: "../../etc/passwd" })).toThrow("Unsafe path parameter");
    expect(() => client.getAvailabilityStatus(RESOURCE_URI, {}, { signal: undefined })).toBeDefined();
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
    const tool = tools.find((entry) => entry.name === "metadata_get");
    if (!tool) {
      throw new Error("metadata_get tool missing");
    }
    const result = await tool.handler({ name: "types" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: "types" }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/providers/Microsoft.ResourceHealth/metadata/types");
  });

  test("availability_statuses_get_by_resource validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("availability_statuses_get_by_resource", {});
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("availability_statuses_get_by_resource", { resourceUri: RESOURCE_URI });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("emerging_issues_get rejects issue names outside the enum", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "default" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const rejected = await server.callTool("emerging_issues_get", { issueName: "other" });
    expect(rejected.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const accepted = await server.callTool("emerging_issues_get", { issueName: "default" });
    expect(accepted.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
