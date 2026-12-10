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
  AvailabilityStatusesListBySubscriptionInput,
  EventsListBySingleResourceInput,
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
  id: "/subscriptions/sub-1/providers/Microsoft.ResourceHealth/availabilityStatuses/current",
  location: "eastus",
  name: "current",
  type: "Microsoft.ResourceHealth/AvailabilityStatuses",
  properties: {
    availabilityState: "Available",
    detailedStatus: "We have not seen any issues with your virtual machine",
    occurredTime: "2016-03-29T09:12:00Z",
    reasonChronicity: "Persistent",
    reasonType: "Unplanned",
    reportedTime: "2016-05-04T14:11:29.7598931Z",
    summary: "Vm is available",
  },
};

const AVAILABILITY_LIST = {
  nextLink: "https://management.azure.com/next",
  value: [AVAILABILITY_STATUS],
};

const EVENT = {
  id: "/providers/Microsoft.ResourceHealth/events/BC_1-FXZ",
  name: "BC_1-FXZ",
  type: "/providers/Microsoft.ResourceHealth/events",
  properties: {
    eventLevel: "Informational",
    eventSource: "ResourceHealth",
    eventType: "ServiceIssue",
    header: "Your service might have been impacted by an Azure service issue",
    hirStage: "resolved",
    isHIR: false,
    level: "Warning",
    priority: 2,
    status: "Active",
    summary: "An outage alert is being investigated.",
    title: "ACTIVE: Virtual machines in West US",
  },
};

const EVENT_LIST = {
  nextLink: "https://management.azure.com/next",
  value: [EVENT],
};

const EMERGING_ISSUE = {
  id: "/providers/Microsoft.ResourceHealth/emergingissues/default",
  name: "default",
  type: "/providers/Microsoft.ResourceHealth/emergingissues",
  properties: {
    refreshTimestamp: "2019-12-17T09:12:00Z",
    statusActiveEvents: [
      { cloud: "Public", severity: "Information", stage: "Active", title: "Storage - West Europe" },
    ],
    statusBanners: [{ cloud: "Public", message: "Testing backup site", title: "banner" }],
  },
};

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
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 9 Resource Health operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(9);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /providers/Microsoft.ResourceHealth/emergingIssues")).toBe(true);
    expect(keys.has("GET /providers/Microsoft.ResourceHealth/emergingIssues/{issueName}")).toBe(true);
    expect(keys.has("GET /providers/Microsoft.ResourceHealth/operations")).toBe(true);
    expect(
      keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.ResourceHealth/availabilityStatuses")
    ).toBe(true);
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.ResourceHealth/events")).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ResourceHealth/availabilityStatuses"
      )
    ).toBe(true);
    expect(keys.has("GET /{resourceUri}/providers/Microsoft.ResourceHealth/availabilityStatuses")).toBe(true);
    expect(
      keys.has("GET /{resourceUri}/providers/Microsoft.ResourceHealth/availabilityStatuses/current")
    ).toBe(true);
    expect(keys.has("GET /{resourceUri}/providers/Microsoft.ResourceHealth/events")).toBe(true);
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
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.ResourceHealth/events", {
        subscriptionId: "sub-1",
      })
    ).toBe("/subscriptions/sub-1/providers/Microsoft.ResourceHealth/events");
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

describe("ResourceHealthClient", () => {
  test("listEmergingIssues calls the emerging issues endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [EMERGING_ISSUE] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listEmergingIssues();

    expect(result?.value?.[0]?.properties?.statusBanners?.[0]?.title).toBe("banner");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.ResourceHealth/emergingIssues");
    expect(url.searchParams.get("api-version")).toBe("2018-07-01");
  });

  test("getEmergingIssue substitutes the issueName path parameter", async () => {
    const mock = makeFetch([jsonResponse(EMERGING_ISSUE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getEmergingIssue({ issueName: "default" });

    expect(result?.name).toBe("default");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.ResourceHealth/emergingIssues/default"
    );
  });

  test("listOperations returns the operation list", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "Microsoft.ResourceHealth/events/read" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listOperations();

    expect(result?.value[0]?.name).toBe("Microsoft.ResourceHealth/events/read");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/providers/Microsoft.ResourceHealth/operations");
  });

  test("listAvailabilityStatusesBySubscription forwards $filter and $expand", async () => {
    const mock = makeFetch([jsonResponse(AVAILABILITY_LIST)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listAvailabilityStatusesBySubscription({
      subscriptionId: "sub-1",
      filter: "availabilityState eq 'Unavailable'",
      expand: "recommendedactions",
    });

    expect(result?.value?.[0]?.properties?.availabilityState).toBe("Available");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.ResourceHealth/availabilityStatuses");
    expect(url.searchParams.get("$filter")).toBe("availabilityState eq 'Unavailable'");
    expect(url.searchParams.get("$expand")).toBe("recommendedactions");
  });

  test("listEventsBySubscription forwards $filter and view", async () => {
    const mock = makeFetch([jsonResponse(EVENT_LIST)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listEventsBySubscription({
      subscriptionId: "sub-1",
      filter: "service eq 'Virtual Machines'",
      view: "full",
    });

    expect(result?.value?.[0]?.properties?.eventType).toBe("ServiceIssue");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.ResourceHealth/events");
    expect(url.searchParams.get("$filter")).toBe("service eq 'Virtual Machines'");
    expect(url.searchParams.get("view")).toBe("full");
  });

  test("listAvailabilityStatusesByResourceGroup builds the nested path", async () => {
    const mock = makeFetch([jsonResponse(AVAILABILITY_LIST)]);
    const client = new ResourceHealthClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.listAvailabilityStatusesByResourceGroup({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
    });

    expect(result?.value?.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ResourceHealth/availabilityStatuses"
    );
    expect(mock.calls[0]?.url).toStartWith("https://example.test/");
  });

  test("listAvailabilityStatuses passes the resourceUri and keeps its slashes", async () => {
    const mock = makeFetch([jsonResponse(AVAILABILITY_LIST)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listAvailabilityStatuses({
      resourceUri: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Compute/virtualMachines/vm1",
    });

    expect(result?.nextLink).toBe("https://management.azure.com/next");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Compute/virtualMachines/vm1/providers/Microsoft.ResourceHealth/availabilityStatuses"
    );
  });

  test("getAvailabilityStatus returns the current status", async () => {
    const mock = makeFetch([jsonResponse(AVAILABILITY_STATUS)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getAvailabilityStatus({ resourceUri: "/subscriptions/sub-1" });

    expect(result?.name).toBe("current");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.ResourceHealth/availabilityStatuses/current"
    );
  });

  test("listEventsBySingleResource returns the resource events", async () => {
    const mock = makeFetch([jsonResponse(EVENT_LIST)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listEventsBySingleResource({ resourceUri: "/subscriptions/sub-1" });

    expect(result?.value?.[0]?.name).toBe("BC_1-FXZ");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.ResourceHealth/events"
    );
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(AVAILABILITY_LIST),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listAvailabilityStatusesBySubscription({ subscriptionId: "sub-1" });

    expect(result?.value?.length).toBe(1);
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

    await expect(
      client.listAvailabilityStatusesBySubscription({ subscriptionId: "" })
    ).rejects.toThrow("subscriptionId is required");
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
  test("resourcehealth_operations_list handler returns the operation list", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "op" }] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "resourcehealth_operations_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({});
    expect(result).toEqual({ value: [{ name: "op" }] });
  });

  test("resourcehealth_availability_statuses_list_by_subscription validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(AVAILABILITY_LIST)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find(
      (tool) => tool.name === "resourcehealth_availability_statuses_list_by_subscription"
    );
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

  test("resourcehealth_events_list_by_single_resource handler queries the resource events path", async () => {
    const mock = makeFetch([jsonResponse(EVENT_LIST)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "resourcehealth_events_list_by_single_resource");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ resourceUri: "/subscriptions/sub-1", view: "full" });
    expect(result).toEqual(EVENT_LIST);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("view")).toBe("full");
  });

  test("resourcehealth_availability_statuses_get_by_resource handler returns the status", async () => {
    const mock = makeFetch([jsonResponse(AVAILABILITY_STATUS)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find(
      (tool) => tool.name === "resourcehealth_availability_statuses_get_by_resource"
    );
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ resourceUri: "/subscriptions/sub-1" });
    expect(result).toEqual(AVAILABILITY_STATUS);
  });

  test("resourcehealth_emerging_issues_get handler returns the emerging issue", async () => {
    const mock = makeFetch([jsonResponse(EMERGING_ISSUE)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "resourcehealth_emerging_issues_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ issueName: "default" });
    expect(result).toEqual(EMERGING_ISSUE);
  });
});

describe("Zod schemas", () => {
  test("AvailabilityStatusesListBySubscriptionInput rejects unknown properties", () => {
    expect(
      AvailabilityStatusesListBySubscriptionInput.safeParse({ subscriptionId: "s", unexpected: true }).success
    ).toBe(false);
  });

  test("AvailabilityStatusesListBySubscriptionInput rejects an empty subscription id", () => {
    expect(AvailabilityStatusesListBySubscriptionInput.safeParse({ subscriptionId: "" }).success).toBe(false);
  });

  test("EventsListBySingleResourceInput requires the resourceUri", () => {
    expect(EventsListBySingleResourceInput.safeParse({}).success).toBe(false);
    expect(EventsListBySingleResourceInput.safeParse({ resourceUri: "/subscriptions/sub-1" }).success).toBe(true);
  });
});
