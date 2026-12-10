import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  WebDiagnosticsClient,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  MCP_TOOLS,
  SiteAnalysisExecuteInput,
  SiteDetectorsListInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const SCOPE = { subscriptionId: "sub-1", resourceGroupName: "rg-1" };

const DETECTOR_COLLECTION = {
  value: [
    {
      id: "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Web/sites/SampleApp/detectors/runtimeavailability",
      name: "runtimeavailability",
      properties: {
        dataset: [],
        metadata: {
          category: "Availability and Performance",
          description: "This detector analyzes the requests to your application.",
          subCategory: "App Availability",
          supportTopicId: "",
        },
      },
    },
  ],
};

const CATEGORY_COLLECTION = {
  value: [
    {
      id: "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Web/sites/SampleApp/diagnostics/availability",
      name: "availability",
      properties: { description: "Availability" },
    },
  ],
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
  test("SDK_ENDPOINTS covers all 22 Diagnostics operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(22);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/detectors"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/diagnostics/{diagnosticCategory}/analyses/{analysisName}/execute"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/slots/{slot}/diagnostics/{diagnosticCategory}/detectors/{detectorName}/execute"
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
    expect(findTool("web_diagnostics_site_detectors_list")?.path).toBe(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/detectors"
    );
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}", {
        subscriptionId: "sub-1",
        resourceGroupName: "rg-1",
      })
    ).toBe("/subscriptions/sub-1/resourceGroups/rg-1");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal and keeps slashes between segments", () => {
    expect(sanitizePathParam("sub-1/rg-1")).toBe("sub-1/rg-1");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("WebDiagnosticsClient", () => {
  test("listSiteDiagnosticCategories calls the categories endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse(CATEGORY_COLLECTION)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listSiteDiagnosticCategories({ ...SCOPE, siteName: "SampleApp" });

    expect(result?.value?.[0]?.name).toBe("availability");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Web/sites/SampleApp/diagnostics"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-02-01");
  });

  test("listSiteDetectorResponses returns the detector collection", async () => {
    const mock = makeFetch([jsonResponse(DETECTOR_COLLECTION)]);
    const client = new WebDiagnosticsClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.listSiteDetectorResponses({ ...SCOPE, siteName: "SampleApp" });

    expect(result?.value?.[0]?.properties?.metadata?.subCategory).toBe("App Availability");
    expect(mock.calls[0]?.method).toBe("GET");
    expect(mock.calls[0]?.url).toStartWith(
      "https://example.test/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Web/sites/SampleApp/detectors"
    );
  });

  test("getSiteDetectorResponse forwards startTime, endTime and timeGrain", async () => {
    const mock = makeFetch([jsonResponse(DETECTOR_COLLECTION.value[0])]);
    const client = createClient({ fetch: mock.fetch });
    await client.getSiteDetectorResponse({
      ...SCOPE,
      siteName: "SampleApp",
      detectorName: "runtimeavailability",
      startTime: "2018-03-27T00:25:00Z",
      endTime: "2018-03-27T01:10:00Z",
      timeGrain: "PT15M",
    });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Web/sites/SampleApp/detectors/runtimeavailability"
    );
    expect(url.searchParams.get("startTime")).toBe("2018-03-27T00:25:00Z");
    expect(url.searchParams.get("endTime")).toBe("2018-03-27T01:10:00Z");
    expect(url.searchParams.get("timeGrain")).toBe("PT15M");
  });

  test("rejects an invalid timeGrain before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.executeSiteDetector({
        ...SCOPE,
        siteName: "SampleApp",
        diagnosticCategory: "availability",
        detectorName: "runtimeavailability",
        timeGrain: "5 minutes",
      })
    ).rejects.toThrow("Invalid timeGrain");
    expect(mock.calls.length).toBe(0);
  });

  test("executeSiteAnalysis issues a POST on the slot-less execute path", async () => {
    const mock = makeFetch([jsonResponse({ name: "analysis-1" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.executeSiteAnalysis({
      ...SCOPE,
      siteName: "SampleApp",
      diagnosticCategory: "availability",
      analysisName: "analysis-1",
      timeGrain: "PT60M",
    });

    expect(result?.name).toBe("analysis-1");
    expect(mock.calls[0]?.method).toBe("POST");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Web/sites/SampleApp/diagnostics/availability/analyses/analysis-1/execute"
    );
    expect(url.searchParams.get("timeGrain")).toBe("PT60M");
  });

  test("slot endpoints include the slot segment", async () => {
    const mock = makeFetch([jsonResponse(DETECTOR_COLLECTION), emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.listSiteDetectorResponsesSlot({ ...SCOPE, siteName: "SampleApp", slot: "staging" });
    await client.executeSiteDetectorSlot({
      ...SCOPE,
      siteName: "SampleApp",
      slot: "staging",
      diagnosticCategory: "availability",
      detectorName: "runtimeavailability",
    });

    const first = new URL(mock.calls[0]?.url ?? "");
    expect(first.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Web/sites/SampleApp/slots/staging/detectors"
    );
    const second = new URL(mock.calls[1]?.url ?? "");
    expect(second.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Web/sites/SampleApp/slots/staging/diagnostics/availability/detectors/runtimeavailability/execute"
    );
    expect(mock.calls[1]?.method).toBe("POST");
  });

  test("hosting environment endpoint uses the hostingEnvironments path", async () => {
    const mock = makeFetch([jsonResponse(DETECTOR_COLLECTION)]);
    const client = createClient({ fetch: mock.fetch });
    await client.listHostingEnvironmentDetectorResponses({
      ...SCOPE,
      name: "SampleAppServiceEnvironment",
    });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Web/hostingEnvironments/SampleAppServiceEnvironment/detectors"
    );
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(DETECTOR_COLLECTION),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listSiteDetectorResponses({ ...SCOPE, siteName: "SampleApp" });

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

    await expect(client.listSiteDetectorResponses({ ...SCOPE, siteName: "SampleApp" })).rejects.toBeInstanceOf(
      ApiError
    );
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listSiteDiagnosticCategories({ ...SCOPE, siteName: "SampleApp" })).rejects.toBeInstanceOf(
      ApiError
    );
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listSiteDiagnosticCategories({ ...SCOPE, siteName: "SampleApp" })).rejects.toBeInstanceOf(
      ApiError
    );
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.listSiteDetectorResponses({ subscriptionId: "", resourceGroupName: "rg-1", siteName: "SampleApp" })
    ).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listSiteDetectorResponses({ ...SCOPE, siteName: "SampleApp" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listSiteDetectorResponses({ ...SCOPE, siteName: "SampleApp" })).rejects.toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP tool handlers", () => {
  test("web_diagnostics_site_detectors_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(DETECTOR_COLLECTION)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "web_diagnostics_site_detectors_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ ...SCOPE, siteName: "SampleApp" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toEqual(DETECTOR_COLLECTION);
    expect(mock.calls.length).toBe(1);
  });

  test("web_diagnostics_slot_analysis_execute handler posts the execute request", async () => {
    const mock = makeFetch([jsonResponse({ name: "analysis-1" })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "web_diagnostics_slot_analysis_execute");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      ...SCOPE,
      siteName: "SampleApp",
      slot: "staging",
      diagnosticCategory: "availability",
      analysisName: "analysis-1",
      timeGrain: "PT30M",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toEqual({ name: "analysis-1" });
    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toContain(
      "/slots/staging/diagnostics/availability/analyses/analysis-1/execute"
    );
  });

  test("web_diagnostics_site_detector_execute handler resolves an empty 204", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "web_diagnostics_site_detector_execute");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      ...SCOPE,
      siteName: "SampleApp",
      diagnosticCategory: "availability",
      detectorName: "runtimeavailability",
    });
    expect(result).toBeUndefined();
    expect(mock.calls[0]?.method).toBe("POST");
  });

  test("web_diagnostics_hosting_environment_detector_get handler forwards the time range", async () => {
    const mock = makeFetch([jsonResponse(DETECTOR_COLLECTION.value[0])]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "web_diagnostics_hosting_environment_detector_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      ...SCOPE,
      name: "SampleAppServiceEnvironment",
      detectorName: "runtimeavailability",
      timeGrain: "PT15M",
    });
    expect(result).toBeDefined();
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("timeGrain")).toBe("PT15M");
  });
});

describe("Zod schemas", () => {
  test("SiteDetectorsListInput rejects unknown properties", () => {
    expect(SiteDetectorsListInput.safeParse({ ...SCOPE, siteName: "s", unexpected: true }).success).toBe(false);
  });

  test("SiteDetectorsListInput rejects an empty site name", () => {
    expect(SiteDetectorsListInput.safeParse({ ...SCOPE, siteName: "" }).success).toBe(false);
  });

  test("SiteAnalysisExecuteInput enforces the time grain pattern", () => {
    const base = {
      ...SCOPE,
      siteName: "SampleApp",
      diagnosticCategory: "availability",
      analysisName: "analysis-1",
    };
    expect(SiteAnalysisExecuteInput.safeParse({ ...base, timeGrain: "5 minutes" }).success).toBe(false);
    expect(SiteAnalysisExecuteInput.safeParse({ ...base, timeGrain: "PT15M" }).success).toBe(true);
    expect(SiteAnalysisExecuteInput.safeParse(base).success).toBe(true);
  });
});
