import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ResourceHealthClient,
  SDK_ENDPOINTS,
  createClient,
  type AvailabilityStatus,
  type AvailabilityStatusListResult,
  type FetchLike,
  type OperationListResult,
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
const RESOURCE_GROUP = "rg-health";
const RESOURCE_URI = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Compute/virtualMachines/vm1`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.ResourceHealth/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ResourceHealth/availabilityStatuses",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ResourceHealth/availabilityStatuses",
      "GET /{resourceUri}/providers/Microsoft.ResourceHealth/availabilityStatuses",
      "GET /{resourceUri}/providers/Microsoft.ResourceHealth/availabilityStatuses/current",
      "GET /{resourceUri}/providers/Microsoft.ResourceHealth/childAvailabilityStatuses",
      "GET /{resourceUri}/providers/Microsoft.ResourceHealth/childAvailabilityStatuses/current",
      "GET /{resourceUri}/providers/Microsoft.ResourceHealth/childResources",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("ResourceHealthClient", () => {
  test("listOperations targets the management host with api-version and decodes JSON", async () => {
    const payload: OperationListResult = { value: [{ name: "Microsoft.ResourceHealth/operations/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ResourceHealthClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.ResourceHealth/operations");
    expect(url.searchParams.get("api-version")).toBe("2015-01-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listAvailabilityStatusesBySubscription forwards $filter and $expand", async () => {
    const payload: AvailabilityStatusListResult = {
      value: [{ name: "current", properties: { availabilityState: "Available" } }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.listAvailabilityStatusesBySubscription(SUBSCRIPTION, {
      filter: "eventType eq 'ServiceIssue'",
      expand: "recommendedactions",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.ResourceHealth/availabilityStatuses`
    );
    expect(url.searchParams.get("$filter")).toBe("eventType eq 'ServiceIssue'");
    expect(url.searchParams.get("$expand")).toBe("recommendedactions");
    expect(url.searchParams.get("api-version")).toBe("2015-01-01");
  });

  test("listAvailabilityStatusesByResourceGroup fills both path parameters", async () => {
    const empty: AvailabilityStatusListResult = { value: [] };
    const { fetch, calls } = mockFetch(() => json(empty));
    const client = createClient({ fetch });
    await expect(client.listAvailabilityStatusesByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP)).resolves.toEqual(
      empty
    );
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ResourceHealth/availabilityStatuses`
    );
  });

  test("getAvailabilityStatus keeps the multi-segment resourceUri structural", async () => {
    const payload: AvailabilityStatus = { name: "current", properties: { availabilityState: "Unavailable" } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.getAvailabilityStatus(RESOURCE_URI);
    expect(result).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${RESOURCE_URI}/providers/Microsoft.ResourceHealth/availabilityStatuses/current`
    );
  });

  test("child availability and child resource listings hit their own routes", async () => {
    const empty: AvailabilityStatusListResult = { value: [] };
    const { fetch, calls } = mockFetch(() => json(empty));
    const client = createClient({ fetch });
    await client.listChildAvailabilityStatuses(RESOURCE_URI);
    await client.getChildAvailabilityStatus(RESOURCE_URI);
    await client.listChildResources(RESOURCE_URI, { filter: "atScope()" });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `${RESOURCE_URI}/providers/Microsoft.ResourceHealth/childAvailabilityStatuses`,
      `${RESOURCE_URI}/providers/Microsoft.ResourceHealth/childAvailabilityStatuses/current`,
      `${RESOURCE_URI}/providers/Microsoft.ResourceHealth/childResources`,
    ]);
    expect(new URL(calls[2]?.url ?? "").searchParams.get("$filter")).toBe("atScope()");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload: AvailabilityStatusListResult = { value: [{ name: "current" }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new ResourceHealthClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAvailabilityStatuses(RESOURCE_URI)).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new ResourceHealthClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON, CRLF headers and cross-origin base URLs", async () => {
    const traversal = new ResourceHealthClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getAvailabilityStatus("/subscriptions/../secrets")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new ResourceHealthClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    const crlf = new ResourceHealthClient({
      fetch: mockFetch(() => json({})).fetch,
      token: "bad\r\nX-Injected: 1",
      maxRetries: 0,
    });
    await expect(crlf.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");

    expect(() => new ResourceHealthClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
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
    const { fetch } = mockFetch(() => json({ value: [{ name: "Microsoft.ResourceHealth/operations/read" }] }));
    const tools = createMcpTools(new ResourceHealthClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"Microsoft.ResourceHealth/operations/read"}]}');
  });

  test("availability_statuses_get_by_resource validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new ResourceHealthClient({ fetch }));
    const invalid = await server.callTool("availability_statuses_get_by_resource", { resourceUri: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("availability_statuses_get_by_resource", {
      resourceUri: RESOURCE_URI,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("child_resources_list forwards query parameters and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new ResourceHealthClient({ fetch }));
    const result = await server.callTool("child_resources_list", {
      resourceUri: RESOURCE_URI,
      filter: "atScope()",
      expand: "recommendedactions",
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("atScope()");
    expect(url.searchParams.get("$expand")).toBe("recommendedactions");

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});
