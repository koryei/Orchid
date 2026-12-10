import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ResourceHealthClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  AvailabilityStatusesListByResourceGroupInput,
  AvailabilityStatusesListBySubscriptionIdInput,
  AvailabilityStatusesListInput,
  MCP_TOOLS,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const AVAILABILITY_STATUS = {
  id: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Compute/virtualMachines/vm1/providers/Microsoft.ResourceHealth/availabilityStatuses/current",
  location: "eastus",
  name: "current",
  type: "Microsoft.ResourceHealth/AvailabilityStatuses",
  properties: {
    availabilityState: "Available",
    detailedStatus: "We have not seen any issues with your virtual machine",
    occuredTime: "2016-03-29T09:12:00Z",
    reasonChronicity: "Persistent",
    reasonType: "Unplanned",
    recommendedActions: [
      {
        action: "To start this virtualmachine, open the resource blade and click Start",
        actionUrl: "<#ResourceBlade>",
        actionUrlText: "resourceblade",
      },
    ],
    reportedTime: "2016-05-04T14:11:29.7598931Z",
    summary: "Vm is available",
  },
};

const AVAILABILITY_LIST = {
  nextLink: "https://management.azure.com/next",
  value: [AVAILABILITY_STATUS],
};

const EMERGING_ISSUE = {
  id: "/providers/Microsoft.ResourceHealth/emergingissues/default",
  name: "default",
  type: "/providers/Microsoft.ResourceHealth/emergingissues",
  properties: {
    refreshTimestamp: "2019-12-17T09:12:00Z",
    statusActiveEvents: [
      {
        cloud: "Public",
        severity: "Information",
        stage: "Active",
        title: "Automatic updates to the dial tone page from ACM - SHD event",
        trackingId: "KTTK-TZ8",
      },
    ],
    statusBanners: [
      {
        cloud: "Public",
        lastModifiedTime: "2019-12-15T08:04:00Z",
        message: "Testing backup site",
        title: "Automatic updates to the dial tone page from ACM - banner",
      },
    ],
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
  test("SDK_ENDPOINTS covers all 10 Resource Health operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(10);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /providers/Microsoft.ResourceHealth/emergingIssues")).toBe(true);
    expect(keys.has("GET /providers/Microsoft.ResourceHealth/emergingIssues/{issueName}")).toBe(true);
    expect(keys.has("GET /providers/Microsoft.ResourceHealth/operations")).toBe(true);
    expect(
      keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.ResourceHealth/availabilityStatuses")
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ResourceHealth/availabilityStatuses"
      )
    ).toBe(true);
    expect(keys.has("GET /{resourceUri}/providers/Microsoft.ResourceHealth/availabilityStatuses")).toBe(true);
    expect(
      keys.has("GET /{resourceUri}/providers/Microsoft.ResourceHealth/availabilityStatuses/current")
    ).toBe(true);
    expect(keys.has("GET /{resourceUri}/providers/Microsoft.ResourceHealth/childAvailabilityStatuses")).toBe(
      true
    );
    expect(
      keys.has("GET /{resourceUri}/providers/Microsoft.ResourceHealth/childAvailabilityStatuses/current")
    ).toBe(true);
    expect(keys.has("GET /{resourceUri}/providers/Microsoft.ResourceHealth/childResources")).toBe(true);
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
    expect(findTool("resourcehealth_operations_list")?.path).toBe(
      "/providers/Microsoft.ResourceHealth/operations"
    );
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/x", {
        subscriptionId: "sub-1",
        resourceGroupName: "rg-1",
      })
    ).toBe("/subscriptions/sub-1/resourceGroups/rg-1/providers/x");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow(
      "Missing required path parameter"
    );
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

describe("ResourceHealthClient", () => {
  test("listEmergingIssues calls the emerging issues endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [EMERGING_ISSUE] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listEmergingIssues();

    expect(result.value?.[0]?.name).toBe("default");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.ResourceHealth/emergingIssues");
    expect(url.searchParams.get("api-version")).toBe("2017-07-01");
  });

  test("getEmergingIssue resolves the issueName path parameter", async () => {
    const mock = makeFetch([jsonResponse(EMERGING_ISSUE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getEmergingIssue({ issueName: "default" });

    expect(result.properties?.statusBanners?.[0]?.title).toBe(
      "Automatic updates to the dial tone page from ACM - banner"
    );
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/providers/Microsoft.ResourceHealth/emergingIssues/default");
  });

  test("listOperations returns the operation list", async () => {
    const mock = makeFetch([
      jsonResponse({ value: [{ name: "Microsoft.ResourceHealth/availabilityStatuses/read" }] }),
    ]);
    const client = new ResourceHealthClient({ fetch: mock.fetch });
    const result = await client.listOperations();

    expect(result.value[0]?.name).toBe("Microsoft.ResourceHealth/availabilityStatuses/read");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/providers/Microsoft.ResourceHealth/operations");
  });

  test("listBySubscriptionId forwards $filter and $expand", async () => {
    const mock = makeFetch([jsonResponse(AVAILABILITY_LIST)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listBySubscriptionId({
      subscriptionId: "sub-1",
      filter: "eventType eq 'StatusChange'",
      expand: "recommendedactions",
    });

    expect(result.value[0]?.properties?.availabilityState).toBe("Available");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.ResourceHealth/availabilityStatuses");
    expect(url.searchParams.get("$filter")).toBe("eventType eq 'StatusChange'");
    expect(url.searchParams.get("$expand")).toBe("recommendedactions");
  });

  test("listByResourceGroup resolves subscription and resource group segments", async () => {
    const mock = makeFetch([jsonResponse(AVAILABILITY_LIST)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listByResourceGroup({ subscriptionId: "sub-1", resourceGroupName: "rg-1" });

    expect(result.nextLink).toBe("https://management.azure.com/next");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ResourceHealth/availabilityStatuses"
    );
  });

  test("listAvailabilityStatuses encodes the resourceUri segments", async () => {
    const mock = makeFetch([jsonResponse(AVAILABILITY_LIST)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listAvailabilityStatuses({
      resourceUri: "/subscriptions/sub-1/resourceGroups/rg",
    });

    expect(result.value.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.ResourceHealth/availabilityStatuses"
    );
  });

  test("getByResource returns the current availability status", async () => {
    const mock = makeFetch([jsonResponse(AVAILABILITY_STATUS)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getByResource({ resourceUri: "/subscriptions/sub-1" });

    expect(result.name).toBe("current");
    expect(result.properties?.summary).toBe("Vm is available");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.ResourceHealth/availabilityStatuses/current"
    );
  });

  test("listChildAvailabilityStatuses hits the child availability path", async () => {
    const mock = makeFetch([jsonResponse(AVAILABILITY_LIST)]);
    const client = createClient({ fetch: mock.fetch });
    await client.listChildAvailabilityStatuses({ resourceUri: "/subscriptions/sub-1" });

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.ResourceHealth/childAvailabilityStatuses"
    );
  });

  test("getChildByResource hits the child current path", async () => {
    const mock = makeFetch([jsonResponse(AVAILABILITY_STATUS)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getChildByResource({ resourceUri: "/subscriptions/sub-1" });

    expect(result.properties?.reasonChronicity).toBe("Persistent");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.ResourceHealth/childAvailabilityStatuses/current"
    );
  });

  test("listChildResources hits the child resources path", async () => {
    const mock = makeFetch([jsonResponse(AVAILABILITY_LIST)]);
    const client = createClient({ fetch: mock.fetch });
    await client.listChildResources({ resourceUri: "/subscriptions/sub-1" });

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.ResourceHealth/childResources"
    );
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(AVAILABILITY_LIST),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listBySubscriptionId({ subscriptionId: "sub-1" });

    expect(result.value.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listOperations()).rejects.toBeInstanceOf(ApiError);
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

    await expect(client.listBySubscriptionId({ subscriptionId: "" })).rejects.toThrow(
      "subscriptionId is required"
    );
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

  test("honours a custom base URL and api version", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test",
      apiVersion: "2015-01-01",
    });
    await client.listOperations();

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.searchParams.get("api-version")).toBe("2015-01-01");
  });
});

describe("MCP tool handlers", () => {
  test("resourcehealth_availability_statuses_list_by_subscription validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(AVAILABILITY_LIST)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "resourcehealth_availability_statuses_list_by_subscription");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ subscriptionId: "sub-1", expand: "recommendedactions" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("$expand")).toBe("recommendedactions");
  });

  test("resourcehealth_availability_statuses_list_by_resource_group handler builds the scoped path", async () => {
    const mock = makeFetch([jsonResponse(AVAILABILITY_LIST)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find(
      (tool) => tool.name === "resourcehealth_availability_statuses_list_by_resource_group"
    );
    expect(entry).toBeDefined();
    if (!entry) return;

    await entry.handler({ subscriptionId: "sub-1", resourceGroupName: "rg-1" });
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ResourceHealth/availabilityStatuses"
    );
  });

  test("resourcehealth_availability_statuses_get_by_resource returns the status", async () => {
    const mock = makeFetch([jsonResponse(AVAILABILITY_STATUS)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "resourcehealth_availability_statuses_get_by_resource");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ resourceUri: "/subscriptions/sub-1" });
    expect(result).toEqual(AVAILABILITY_STATUS);
  });

  test("resourcehealth_emerging_issues_get handler resolves the issue name", async () => {
    const mock = makeFetch([jsonResponse(EMERGING_ISSUE)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "resourcehealth_emerging_issues_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ issueName: "default" });
    expect(result).toEqual(EMERGING_ISSUE);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.ResourceHealth/emergingIssues/default"
    );
  });

  test("resourcehealth_emerging_issues_list handler returns the list", async () => {
    const mock = makeFetch([jsonResponse({ value: [EMERGING_ISSUE] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "resourcehealth_emerging_issues_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({});
    expect(result).toEqual({ value: [EMERGING_ISSUE] });
  });

  test("resourcehealth_child_resources_list handler hits the child resources path", async () => {
    const mock = makeFetch([jsonResponse(AVAILABILITY_LIST)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "resourcehealth_child_resources_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    await entry.handler({ resourceUri: "/subscriptions/sub-1" });
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.ResourceHealth/childResources"
    );
  });
});

describe("Zod schemas", () => {
  test("AvailabilityStatusesListBySubscriptionIdInput rejects unknown properties", () => {
    expect(
      AvailabilityStatusesListBySubscriptionIdInput.safeParse({ subscriptionId: "s", unexpected: true }).success
    ).toBe(false);
  });

  test("AvailabilityStatusesListBySubscriptionIdInput rejects an empty subscription id", () => {
    expect(AvailabilityStatusesListBySubscriptionIdInput.safeParse({ subscriptionId: "" }).success).toBe(false);
  });

  test("AvailabilityStatusesListByResourceGroupInput requires the resource group name", () => {
    expect(AvailabilityStatusesListByResourceGroupInput.safeParse({ subscriptionId: "s" }).success).toBe(false);
    expect(
      AvailabilityStatusesListByResourceGroupInput.safeParse({ subscriptionId: "s", resourceGroupName: "rg" })
        .success
    ).toBe(true);
  });

  test("AvailabilityStatusesListInput requires resourceUri", () => {
    expect(AvailabilityStatusesListInput.safeParse({}).success).toBe(false);
    expect(AvailabilityStatusesListInput.safeParse({ resourceUri: "/subscriptions/s" }).success).toBe(true);
  });
});
