import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUB_ID = "00000000-0000-0000-0000-000000000000";
const RESOURCE_GROUP = "Sample-WestUSResourceGroup";
const SITE_NAME = "SampleApp";
const SLOT = "staging";
const ENVIRONMENT = "SampleAppServiceEnvironment";
const CATEGORY = "availability";
const ANALYSIS = "analysis-1";
const DETECTOR = "runtimeavailability";

const WEB = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Web`;
const SITE_PATH = `${WEB}/sites/${SITE_NAME}`;
const SLOT_PATH = `${SITE_PATH}/slots/${SLOT}`;
const SITE_TEMPLATE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}";
const SLOT_TEMPLATE = `${SITE_TEMPLATE}/slots/{slot}`;
const ENVIRONMENT_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}";
const DETECTOR_RESPONSE = {
  id: `${SITE_PATH}/detectors/${DETECTOR}`,
  name: DETECTOR,
  properties: {
    metadata: {
      category: "Availability and Performance",
      description: "This detector analyzes the requests to your application.",
      subCategory: "App Availability",
    },
    dataset: [
      {
        renderingProperties: { renderingType: "TimeSeries", title: "Requests by Status Code" },
        table: {
          tableName: "Table_0",
          columns: [
            { columnName: "PreciseTimeStamp", columnType: "datetime", dataType: "DateTime" },
            { columnName: "count_Http2xx", columnType: "long", dataType: "Int64" },
          ],
          rows: [["2018-03-27T00:25:00Z", "772705"]],
        },
      },
    ],
  },
};

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

function makeClient(fetchImpl: FetchLike, extra: { accessToken?: string } = {}): OrchidClient {
  return new OrchidClient({
    fetch: fetchImpl,
    subscriptionId: SUB_ID,
    resourceGroupName: RESOURCE_GROUP,
    ...extra,
  });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(22);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(22);
    expect(keys).toContain(`GET ${ENVIRONMENT_TEMPLATE}/detectors`);
    expect(keys).toContain(`POST ${SLOT_TEMPLATE}/diagnostics/{diagnosticCategory}/detectors/{detectorName}/execute`);
    expect(SDK_ENDPOINTS.filter((entry) => entry.method === "POST")).toHaveLength(4);
  });
});

describe("OrchidClient", () => {
  test("listSiteDiagnosticCategories sends api-version, auth and Accept headers", async () => {
    const payload = { value: [{ name: "availability", properties: { description: "Availability" } }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = makeClient(fetch, { accessToken: "token-123" });
    const result = await client.listSiteDiagnosticCategories({ siteName: SITE_NAME });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(`${SITE_PATH}/diagnostics`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2016-03-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("getSiteDetectorResponse interpolates path params and forwards the time window", async () => {
    const { fetch, calls } = mockFetch(() => json(DETECTOR_RESPONSE));
    const client = makeClient(fetch);
    const result = await client.getSiteDetectorResponse(
      { siteName: SITE_NAME, detectorName: DETECTOR },
      { startTime: "2024-01-01T00:00:00Z", endTime: "2024-01-02T00:00:00Z", timeGrain: "PT1H" }
    );
    expect(result.name).toBe(DETECTOR);
    expect(calls[0]?.url.pathname).toBe(`${SITE_PATH}/detectors/${DETECTOR}`);
    expect(calls[0]?.url.searchParams.get("startTime")).toBe("2024-01-01T00:00:00Z");
    expect(calls[0]?.url.searchParams.get("timeGrain")).toBe("PT1H");
  });

  test("executeSiteAnalysis POSTs to the execute path with the time grain", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: ANALYSIS, properties: { payload: [] } }));
    const client = makeClient(fetch);
    const result = await client.executeSiteAnalysis(
      { siteName: SITE_NAME, diagnosticCategory: CATEGORY, analysisName: ANALYSIS },
      { timeGrain: "PT1M" }
    );
    expect(result.name).toBe(ANALYSIS);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(`${SITE_PATH}/diagnostics/${CATEGORY}/analyses/${ANALYSIS}/execute`);
    expect(calls[0]?.url.searchParams.get("timeGrain")).toBe("PT1M");
  });

  test("slot endpoints target the slot-scoped paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
    });
    await client.listSiteDetectorResponsesSlot({ siteName: SITE_NAME, slot: SLOT });
    await client.getSiteDetectorSlot({
      siteName: SITE_NAME,
      slot: SLOT,
      diagnosticCategory: CATEGORY,
      detectorName: DETECTOR,
    });
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${SLOT_PATH}/detectors`,
      `${SLOT_PATH}/diagnostics/${CATEGORY}/detectors/${DETECTOR}`,
    ]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await expect(client.listSiteDiagnosticCategories({ siteName: SITE_NAME })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await client.listSiteDetectors({ siteName: SITE_NAME, diagnosticCategory: CATEGORY }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 and rejects malformed JSON on success", async () => {
    const notFound = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({
      fetch: notFound.fetch,
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      maxRetries: 3,
    });
    await expect(
      client.getSiteDiagnosticCategory({ siteName: SITE_NAME, diagnosticCategory: CATEGORY })
    ).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const strictClient = makeClient(malformed.fetch);
    await expect(strictClient.listSiteDiagnosticCategories({ siteName: SITE_NAME })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = makeClient(mockFetch(() => json({})).fetch);
    expect(() => client.buildUrl("/x/{siteName}", { siteName: "../other" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/x/{siteName}", { siteName: "a/b" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/x/{siteName}", { siteName: "" })).toThrow("Missing required path parameter");
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/servers")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({
      fetch: fetchImpl,
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      maxRetries: 0,
    });
    await expect(
      client.listSiteDiagnosticCategories({ siteName: SITE_NAME }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.listSiteDiagnosticCategories({ siteName: SITE_NAME });
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool with a handler per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("list_site_diagnostic_categories handler executes the SDK call and returns JSON text", async () => {
    const payload = { value: [{ name: "availability" }] };
    const tools = createMcpTools(makeClient(mockFetch(() => json(payload)).fetch));
    const tool = tools.find((entry) => entry.name === "list_site_diagnostic_categories");
    if (!tool) {
      throw new Error("list_site_diagnostic_categories tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, siteName: SITE_NAME });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("get_site_detector validates input and reports HTTP failures as tool errors", async () => {
    const server = createMcpServer(makeClient(mockFetch(() => json({ code: "NotFound" }, 404)).fetch));
    const invalid = await server.callTool("get_site_detector", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      siteName: SITE_NAME,
      diagnosticCategory: CATEGORY,
      detectorName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_site_detector", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      siteName: SITE_NAME,
      diagnosticCategory: CATEGORY,
      detectorName: DETECTOR,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("execute tools dispatch POST requests with the time window", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: DETECTOR, properties: { issueDetected: false } }));
    const server = createMcpServer(makeClient(fetch));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      siteName: SITE_NAME,
      diagnosticCategory: CATEGORY,
      detectorName: DETECTOR,
    };
    const result = await server.callTool("execute_site_detector", { ...base, timeGrain: "PT15M" });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(`${SITE_PATH}/diagnostics/${CATEGORY}/detectors/${DETECTOR}/execute`);
    expect(calls[0]?.url.searchParams.get("timeGrain")).toBe("PT15M");

    const slotResult = await server.callTool("execute_site_detector_slot", {
      ...base,
      slot: SLOT,
    });
    expect(slotResult.isError).toBeUndefined();
    expect(calls[1]?.url.pathname).toBe(`${SLOT_PATH}/diagnostics/${CATEGORY}/detectors/${DETECTOR}/execute`);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(makeClient(mockFetch(() => json({})).fetch));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
