import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

interface Mocked {
  fetch: FetchLike;
  calls: Recorded[];
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): Mocked {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

const scope = {
  subscriptionId: "34adfa4f-cedf-4dc0-ba29-b6d1a69ab345",
  resourceGroupName: "Sample-WestUSResourceGroup",
  siteName: "SampleApp",
};

const SPEC_OPERATIONS = 22;

describe("SDK endpoint manifest", () => {
  test("covers all 22 OpenAPI operations with unique operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(SPEC_OPERATIONS);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(SPEC_OPERATIONS);
    expect(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).size).toBe(SPEC_OPERATIONS);
    expect(SDK_ENDPOINTS.filter((e) => e.method === "POST")).toHaveLength(4);
    expect(SDK_ENDPOINTS.filter((e) => e.method === "GET")).toHaveLength(18);
  });

  test("every path starts at /subscriptions and uses Azure ARM shape", () => {
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}"))
        .toBe(true);
      expect(endpoint.path).toContain("/providers/Microsoft.Web/");
    }
  });
});

describe("OrchidClient", () => {
  test("listSiteDiagnosticCategories hits the diagnostics path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "availability" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listSiteDiagnosticCategories(scope);
    expect(result.value[0]?.name).toBe("availability");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${scope.subscriptionId}/resourceGroups/${scope.resourceGroupName}` +
        `/providers/Microsoft.Web/sites/${scope.siteName}/diagnostics`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("executeSiteDetector encodes path params and forwards the time range window", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "sitecrashes" }));
    const client = createClient({ fetch, token: "azure-token" });
    await client.executeSiteDetector({
      ...scope,
      diagnosticCategory: "availability",
      detectorName: "site crashes/1",
      startTime: "2024-01-01T00:00:00Z",
      endTime: "2024-01-02T00:00:00Z",
      timeGrain: "PT1H",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/diagnostics/availability/detectors/site%20crashes%2F1/execute")).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(url.searchParams.get("startTime")).toBe("2024-01-01T00:00:00Z");
    expect(url.searchParams.get("endTime")).toBe("2024-01-02T00:00:00Z");
    expect(url.searchParams.get("timeGrain")).toBe("PT1H");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer azure-token");
  });

  test("slot operations route through the slots segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.listSiteAnalysesSlot({ ...scope, slot: "staging", diagnosticCategory: "availability" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${scope.subscriptionId}/resourceGroups/${scope.resourceGroupName}` +
        `/providers/Microsoft.Web/sites/${scope.siteName}/slots/staging` +
        "/diagnostics/availability/analyses"
    );
  });

  test("getHostingEnvironmentDetectorResponse uses the hostingEnvironments segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "runtimeavailability" }));
    const client = new OrchidClient({ fetch });
    await client.getHostingEnvironmentDetectorResponse({
      subscriptionId: scope.subscriptionId,
      resourceGroupName: scope.resourceGroupName,
      name: "SampleAppServiceEnvironment",
      detectorName: "runtimeavailability",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("/hostingEnvironments/SampleAppServiceEnvironment/detectors/runtimeavailability");
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listSiteDetectorResponses(scope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError with status and body", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listSiteDetectorResponses(scope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listSiteDiagnosticCategories(scope)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getSiteDiagnosticCategory({ ...scope, diagnosticCategory: "availability" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listSiteDetectorResponses(scope, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const ok = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() =>
      ok.listSiteDetectorResponses({ subscriptionId: "", resourceGroupName: "rg", siteName: "app" })
    ).toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.listSiteDetectorResponses(scope)).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SPEC_OPERATIONS);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
    }
  });

  test("list_site_diagnostic_categories handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "availability" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_site_diagnostic_categories");
    if (!tool) {
      throw new Error("list_site_diagnostic_categories tool missing");
    }
    const result = await tool.handler(scope);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [{ name: "availability" }] }));
  });

  test("invalid input and HTTP failures both surface as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_site_detector", { ...scope, diagnosticCategory: "availability" });
    expect(invalid.isError).toBe(true);
    const badGrain = await server.callTool("execute_site_analysis_slot", {
      ...scope,
      slot: "staging",
      diagnosticCategory: "availability",
      analysisName: "appanalysis",
      timeGrain: "nope",
    });
    expect(badGrain.isError).toBe(true);
    const failure = await server.callTool("execute_site_analysis_slot", {
      ...scope,
      slot: "staging",
      diagnosticCategory: "availability",
      analysisName: "appanalysis",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result while listTools stays complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SPEC_OPERATIONS);
  });
});
