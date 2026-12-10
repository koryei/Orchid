import { describe, expect, test } from "bun:test";
import {
  ApiError,
  QuotaClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  AutoQuotaIncreaseCreateInput,
  MCP_TOOLS,
  QuotaRequestCreateInput,
  QuotaRequestsListStatusInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  headers: Record<string, string>;
}

const SUBSCRIPTION = "00000000-0000-0000-0000-000000000000";
const PROVIDER = "Microsoft.Compute";
const LOCATION = "eastus";
const RESOURCE = "standardFSv2Family";

const QUOTA_LIMIT = {
  currentValue: 0,
  limit: 100,
  name: { localizedValue: "Standard FSv2 Family vCPUs", value: "standardFSv2Family" },
  unit: "Count",
};

const QUOTA_REQUEST = {
  id: "2B5C8515-37D8-4B6A-879B-CD641A2CF605",
  name: "00000000-0000-0000-0000-000000000000/2B5C8515-37D8-4B6A-879B-CD641A2CF605",
  type: "Microsoft.Capacity/serviceLimitsRequests",
  properties: {
    message: "Request completed",
    provisioningState: "Succeeded",
    requestSubmitTime: "2019-08-19T19:23:17.904Z",
    value: [
      {
        limit: 200,
        message: "Request completed",
        name: { localizedValue: "Standard HCS Family vCPUs", value: "standardHCSFamily" },
        provisioningState: "Succeeded",
        subRequestId: "AD07450A-DE86-4FD3-859B-107BEF218C4C",
      },
    ],
  },
};

const AUTO_QUOTA_INCREASE = {
  id: `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Capacity/autoQuotaIncrease`,
  name: "Automatic Quota Increase",
  type: "Microsoft.Capacity/autoQuotaIncrease",
  properties: {
    settings: { autoQuotaIncreaseState: "enabled" },
    onSuccess: { emailActions: { value: [{ emailAddress: "itsupport@contoso.com" }] } },
    supportTicketAction: { severity: "Minimal", country: "US", preferredContactMethod: "Phone" },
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
    const headerBag: Record<string, string> = {};
    new Headers(init?.headers ?? {}).forEach((value, key) => {
      headerBag[key] = value;
    });
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      headers: headerBag,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 8 quota operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(8);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has(`GET /subscriptions/{subscriptionId}/providers/Microsoft.Capacity/autoQuotaIncrease`)).toBe(
      true
    );
    expect(keys.has(`PUT /subscriptions/{subscriptionId}/providers/Microsoft.Capacity/autoQuotaIncrease`)).toBe(
      true
    );
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/providers/Microsoft.Capacity/resourceProviders/{providerId}/locations/{location}/serviceLimits"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/providers/Microsoft.Capacity/resourceProviders/{providerId}/locations/{location}/serviceLimits/{resourceName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "PATCH /subscriptions/{subscriptionId}/providers/Microsoft.Capacity/resourceProviders/{providerId}/locations/{location}/serviceLimits/{resourceName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "PUT /subscriptions/{subscriptionId}/providers/Microsoft.Capacity/resourceProviders/{providerId}/locations/{location}/serviceLimits/{resourceName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/providers/Microsoft.Capacity/resourceProviders/{providerId}/locations/{location}/serviceLimitsRequests"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/providers/Microsoft.Capacity/resourceProviders/{providerId}/locations/{location}/serviceLimitsRequests/{id}"
      )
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
    expect(findTool("quota_service_limit_get")?.path).toBe(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Capacity/resourceProviders/{providerId}/locations/{location}/serviceLimits/{resourceName}"
    );
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath(
        "/subscriptions/{subscriptionId}/providers/Microsoft.Capacity/resourceProviders/{providerId}/locations/{location}/serviceLimits",
        { subscriptionId: "sub-1", providerId: PROVIDER, location: LOCATION }
      )
    ).toBe(
      `/subscriptions/sub-1/providers/Microsoft.Capacity/resourceProviders/${PROVIDER}/locations/${LOCATION}/serviceLimits`
    );
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal, CRLF and encoded dots", () => {
    expect(sanitizePathParam("/subscriptions/abc/resourceGroups/rg")).toBe("/subscriptions/abc/resourceGroups/rg");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("back\\slash")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("QuotaClient", () => {
  test("getAutoQuotaIncrease calls the autoQuotaIncrease endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse(AUTO_QUOTA_INCREASE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getAutoQuotaIncrease({ subscriptionId: SUBSCRIPTION });

    expect(result?.properties?.settings?.autoQuotaIncreaseState).toBe("enabled");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Capacity/autoQuotaIncrease`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-07-19-preview");
  });

  test("setAutoQuotaIncrease PUTs the settings body", async () => {
    const mock = makeFetch([jsonResponse(AUTO_QUOTA_INCREASE)]);
    const client = createClient({ fetch: mock.fetch });
    const body = { properties: { settings: { autoQuotaIncreaseState: "disabled" as const } } };
    const result = await client.setAutoQuotaIncrease({ subscriptionId: SUBSCRIPTION, body });

    expect(result?.name).toBe("Automatic Quota Increase");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toBe(JSON.stringify(body));
    expect(mock.calls[0]?.headers["content-type"]).toBe("application/json");
  });

  test("listServiceLimits returns the pageable quota limits", async () => {
    const mock = makeFetch([jsonResponse({ value: [QUOTA_LIMIT], nextLink: "next-page" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listServiceLimits({
      subscriptionId: SUBSCRIPTION,
      providerId: PROVIDER,
      location: LOCATION,
    });

    expect(result?.value?.[0]?.limit).toBe(100);
    expect(result?.nextLink).toBe("next-page");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Capacity/resourceProviders/${PROVIDER}/locations/${LOCATION}/serviceLimits`
    );
  });

  test("getServiceLimit targets the resource scoped path", async () => {
    const mock = makeFetch([jsonResponse(QUOTA_LIMIT)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getServiceLimit({
      subscriptionId: SUBSCRIPTION,
      providerId: PROVIDER,
      location: LOCATION,
      resourceName: RESOURCE,
    });

    expect(result?.name?.value).toBe(RESOURCE);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Capacity/resourceProviders/${PROVIDER}/locations/${LOCATION}/serviceLimits/${RESOURCE}`
    );
  });

  test("updateServiceLimit PATCHes with an If-Match header", async () => {
    const mock = makeFetch([jsonResponse({ id: "req-1", properties: { provisioningState: "InProgress" } }, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.updateServiceLimit({
      subscriptionId: SUBSCRIPTION,
      providerId: PROVIDER,
      location: LOCATION,
      resourceName: RESOURCE,
      ifMatch: "F2E0FB94-7F6B-4852-8EE8-67A04BBA6520",
      body: { limit: 200, name: { value: RESOURCE }, unit: "Count" },
    });

    expect(result?.id).toBe("req-1");
    const call = mock.calls[0];
    expect(call?.method).toBe("PATCH");
    expect(call?.headers["if-match"]).toBe("F2E0FB94-7F6B-4852-8EE8-67A04BBA6520");
    expect(call?.body).toContain("\"limit\":200");
  });

  test("createServiceLimit PUTs with an If-Match header", async () => {
    const mock = makeFetch([jsonResponse({ id: "req-2", properties: { provisioningState: "Accepted" } })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createServiceLimit({
      subscriptionId: SUBSCRIPTION,
      providerId: PROVIDER,
      location: LOCATION,
      resourceName: RESOURCE,
      ifMatch: "*",
      body: { limit: 150 },
    });

    expect(result?.id).toBe("req-2");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.headers["if-match"]).toBe("*");
  });

  test("listQuotaRequests forwards $filter, $top and $skiptoken", async () => {
    const mock = makeFetch([jsonResponse({ value: [QUOTA_REQUEST] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listQuotaRequests({
      subscriptionId: SUBSCRIPTION,
      providerId: PROVIDER,
      location: LOCATION,
      filter: "requestSubmitTime ge 2019-08-18T00:00:00Z",
      top: 3,
      skipToken: "token-1",
    });

    expect(result?.value?.[0]?.properties?.provisioningState).toBe("Succeeded");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("requestSubmitTime ge 2019-08-18T00:00:00Z");
    expect(url.searchParams.get("$top")).toBe("3");
    expect(url.searchParams.get("$skiptoken")).toBe("token-1");
  });

  test("getQuotaRequest resolves the request status by id", async () => {
    const mock = makeFetch([jsonResponse(QUOTA_REQUEST)]);
    const client = new QuotaClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.getQuotaRequest({
      subscriptionId: SUBSCRIPTION,
      providerId: PROVIDER,
      location: LOCATION,
      id: "2B5C8515-37D8-4B6A-879B-CD641A2CF605",
    });

    expect(result?.properties?.message).toBe("Request completed");
    expect(mock.calls[0]?.url.startsWith("https://example.test/subscriptions/")).toBe(true);
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ value: [QUOTA_LIMIT] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listServiceLimits({
      subscriptionId: SUBSCRIPTION,
      providerId: PROVIDER,
      location: LOCATION,
    });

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

    await expect(client.getAutoQuotaIncrease({ subscriptionId: SUBSCRIPTION })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 400 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: { code: "BadRequest" } }, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.getQuotaRequest({ subscriptionId: SUBSCRIPTION, providerId: PROVIDER, location: LOCATION, id: "x" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getAutoQuotaIncrease({ subscriptionId: SUBSCRIPTION })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getAutoQuotaIncrease({ subscriptionId: "" })).rejects.toThrow(
      "subscriptionId is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a missing If-Match value before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.createServiceLimit({
        subscriptionId: SUBSCRIPTION,
        providerId: PROVIDER,
        location: LOCATION,
        resourceName: RESOURCE,
        ifMatch: "",
        body: { limit: 1 },
      })
    ).rejects.toThrow("ifMatch is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.getAutoQuotaIncrease({ subscriptionId: SUBSCRIPTION })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getAutoQuotaIncrease({ subscriptionId: SUBSCRIPTION })).rejects.toThrow(
      "Unsupported protocol"
    );
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const hangingFetch = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
      new Promise((_resolve, reject) => {
        const signal = init?.signal;
        if (signal) {
          signal.addEventListener("abort", () => {
            reject(new DOMException("The operation was aborted.", "AbortError"));
          });
        }
      });
    const client = createClient({
      fetch: hangingFetch as typeof globalThis.fetch,
      timeoutMs: 5,
      maxRetries: 0,
    });

    await expect(client.getAutoQuotaIncrease({ subscriptionId: SUBSCRIPTION })).rejects.toThrow("aborted");
  });
});

describe("MCP tool handlers", () => {
  test("quota_service_limits_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ value: [QUOTA_LIMIT] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "quota_service_limits_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: SUBSCRIPTION,
      providerId: PROVIDER,
      location: LOCATION,
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.method).toBe("GET");
  });

  test("quota_service_limit_create handler sends the body and If-Match header", async () => {
    const mock = makeFetch([jsonResponse({ id: "req-3" }, 201)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "quota_service_limit_create");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: SUBSCRIPTION,
      providerId: PROVIDER,
      location: LOCATION,
      resourceName: RESOURCE,
      ifMatch: "*",
      body: { limit: 100, name: { value: RESOURCE } },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.headers["if-match"]).toBe("*");
    expect(mock.calls[0]?.body).toContain("\"limit\":100");
  });

  test("quota_auto_quota_increase_get_properties handler returns the settings", async () => {
    const mock = makeFetch([jsonResponse(AUTO_QUOTA_INCREASE)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "quota_auto_quota_increase_get_properties");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: SUBSCRIPTION });
    expect(result).toEqual(AUTO_QUOTA_INCREASE);
  });

  test("quota_requests_get_status handler returns the request details", async () => {
    const mock = makeFetch([jsonResponse(QUOTA_REQUEST)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "quota_requests_get_status");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: SUBSCRIPTION,
      providerId: PROVIDER,
      location: LOCATION,
      id: "2B5C8515-37D8-4B6A-879B-CD641A2CF605",
    });
    expect(result).toEqual(QUOTA_REQUEST);
  });

  test("quota_requests_list_status handler forwards paging parameters", async () => {
    const mock = makeFetch([jsonResponse({ value: [QUOTA_REQUEST] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "quota_requests_list_status");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: SUBSCRIPTION,
      providerId: PROVIDER,
      location: LOCATION,
      top: 2,
    });
    expect(result).toBeDefined();
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("$top")).toBe("2");
  });

  test("quota_service_limit_update handler PATCHes the quota", async () => {
    const mock = makeFetch([jsonResponse({ id: "req-4" })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "quota_service_limit_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    await entry.handler({
      subscriptionId: SUBSCRIPTION,
      providerId: PROVIDER,
      location: LOCATION,
      resourceName: RESOURCE,
      ifMatch: "etag-1",
      body: { limit: 42 },
    });
    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(mock.calls[0]?.headers["if-match"]).toBe("etag-1");
  });
});

describe("Zod schemas", () => {
  test("QuotaRequestsListStatusInput rejects unknown properties", () => {
    expect(
      QuotaRequestsListStatusInput.safeParse({
        subscriptionId: "s",
        providerId: "p",
        location: "l",
        unexpected: true,
      }).success
    ).toBe(false);
  });

  test("QuotaRequestsListStatusInput rejects an empty location", () => {
    expect(
      QuotaRequestsListStatusInput.safeParse({ subscriptionId: "s", providerId: "p", location: "" }).success
    ).toBe(false);
  });

  test("QuotaRequestCreateInput requires the body and If-Match", () => {
    expect(
      QuotaRequestCreateInput.safeParse({
        subscriptionId: "s",
        providerId: "p",
        location: "l",
        resourceName: "r",
        ifMatch: "*",
      }).success
    ).toBe(false);
    expect(
      QuotaRequestCreateInput.safeParse({
        subscriptionId: "s",
        providerId: "p",
        location: "l",
        resourceName: "r",
        ifMatch: "*",
        body: { limit: 10 },
      }).success
    ).toBe(true);
  });

  test("AutoQuotaIncreaseCreateInput rejects an invalid AQI state", () => {
    expect(
      AutoQuotaIncreaseCreateInput.safeParse({
        subscriptionId: "s",
        body: { properties: { settings: { autoQuotaIncreaseState: "maybe" } } },
      }).success
    ).toBe(false);
    expect(
      AutoQuotaIncreaseCreateInput.safeParse({
        subscriptionId: "s",
        body: { properties: { settings: { autoQuotaIncreaseState: "enabled" } } },
      }).success
    ).toBe(true);
  });
});
