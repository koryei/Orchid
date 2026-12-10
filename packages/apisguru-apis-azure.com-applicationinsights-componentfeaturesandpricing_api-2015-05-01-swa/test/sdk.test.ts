import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ApplicationInsightsComponentBillingFeatures,
  type ApplicationInsightsComponentQuotaStatus,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

const COMPONENT_PARAMS = {
  subscriptionId: "sub",
  resourceGroupName: "my-resource-group",
  resourceName: "my-component",
} as const;

const TEMPLATED_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}";

const RESOLVED_BASE =
  "/subscriptions/sub/resourceGroups/my-resource-group/providers/Microsoft.Insights/components/my-component";

const BILLING: ApplicationInsightsComponentBillingFeatures = {
  CurrentBillingFeatures: ["Basic", "Application Insights Enterprise"],
  DataVolumeCap: {
    Cap: 100,
    MaxHistoryCap: 500,
    ResetTime: 16,
    StopSendNotificationWhenHitCap: true,
    StopSendNotificationWhenHitThreshold: false,
    WarningThreshold: 90,
  },
};

const QUOTA: ApplicationInsightsComponentQuotaStatus = {
  AppId: "887f4bfd-b5fd-40d7-9fc3-123456789abc",
  ExpirationTime: "2017-08-10T05:00:00",
  ShouldBeThrottled: true,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET ${TEMPLATED_BASE}/currentbillingfeatures`,
      `PUT ${TEMPLATED_BASE}/currentbillingfeatures`,
      `GET ${TEMPLATED_BASE}/featurecapabilities`,
      `GET ${TEMPLATED_BASE}/getavailablebillingfeatures`,
      `GET ${TEMPLATED_BASE}/quotastatus`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("componentQuotaStatusGet hits the quota path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(QUOTA));
    const client = new OrchidClient({ fetch });
    const result = await client.componentQuotaStatusGet(COMPONENT_PARAMS);
    expect(result).toEqual(QUOTA);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${RESOLVED_BASE}/quotastatus`);
    expect(url.searchParams.get("api-version")).toBe("2015-05-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("componentCurrentBillingFeaturesGet encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(BILLING));
    const client = createClient({ fetch });
    const result = await client.componentCurrentBillingFeaturesGet({
      subscriptionId: "sub id",
      resourceGroupName: "rg name",
      resourceName: "comp/name",
    });
    expect(result).toEqual(BILLING);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%20name/providers/Microsoft.Insights/components/comp%2Fname/currentbillingfeatures"
    );
    expect(url.searchParams.get("api-version")).toBe("2015-05-01");
  });

  test("componentCurrentBillingFeaturesUpdate issues PUT with a JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(BILLING));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.componentCurrentBillingFeaturesUpdate({
      ...COMPONENT_PARAMS,
      body: BILLING,
    });
    expect(result).toEqual(BILLING);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(BILLING);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${RESOLVED_BASE}/currentbillingfeatures`);
  });

  test("componentFeatureCapabilitiesGet and componentAvailableFeaturesGet return parsed payloads", async () => {
    const capabilities = { MultipleStepWebTest: true, SupportExportData: false, DailyCap: 100 };
    const available = { Result: [{ FeatureName: "Basic", IsMainFeature: true, Title: "Basic" }] };
    const first = mockFetch(() => json(capabilities));
    const client = new OrchidClient({ fetch: first.fetch });
    await expect(client.componentFeatureCapabilitiesGet(COMPONENT_PARAMS)).resolves.toEqual(capabilities);
    expect(new URL(first.calls[0]?.url ?? "").pathname).toBe(`${RESOLVED_BASE}/featurecapabilities`);

    const second = mockFetch(() => json(available));
    const other = new OrchidClient({ fetch: second.fetch });
    await expect(other.componentAvailableFeaturesGet(COMPONENT_PARAMS)).resolves.toEqual(available);
    expect(new URL(second.calls[0]?.url ?? "").pathname).toBe(
      `${RESOLVED_BASE}/getavailablebillingfeatures`
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(QUOTA)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.componentQuotaStatusGet(COMPONENT_PARAMS)).resolves.toEqual(QUOTA);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.componentQuotaStatusGet(COMPONENT_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.componentQuotaStatusGet(COMPONENT_PARAMS)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.componentQuotaStatusGet(COMPONENT_PARAMS)).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
    expect(() =>
      client.componentQuotaStatusGet({ ...COMPONENT_PARAMS, subscriptionId: "" })
    ).toThrow("Missing required path parameter");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.componentQuotaStatusGet(COMPONENT_PARAMS, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${TEMPLATED_BASE}/currentbillingfeatures`,
      `PUT ${TEMPLATED_BASE}/currentbillingfeatures`,
      `GET ${TEMPLATED_BASE}/featurecapabilities`,
      `GET ${TEMPLATED_BASE}/getavailablebillingfeatures`,
      `GET ${TEMPLATED_BASE}/quotastatus`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("component_quota_status_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(QUOTA));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "component_quota_status_get");
    if (!tool) {
      throw new Error("component_quota_status_get tool missing");
    }
    const result = await tool.handler(COMPONENT_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(QUOTA));
  });

  test("component_current_billing_features_update validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("component_current_billing_features_update", {
      subscriptionId: "sub",
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("component_current_billing_features_update", {
      ...COMPONENT_PARAMS,
      body: { CurrentBillingFeatures: ["Basic"] },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(calls[0]?.method).toBe("PUT");
  });

  test("component_feature_capabilities_get serializes data and unknown tools error", async () => {
    const capabilities = { TrackingType: "web", OpenSchema: true };
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(capabilities)).fetch }));
    const ok = await server.callTool("component_feature_capabilities_get", COMPONENT_PARAMS);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(capabilities));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });

  test("component_available_features_get handler forwards path params to the SDK", async () => {
    const available = { Result: [] };
    const { fetch, calls } = mockFetch(() => json(available));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "component_available_features_get");
    if (!tool) {
      throw new Error("component_available_features_get tool missing");
    }
    const result = await tool.handler({ ...COMPONENT_PARAMS, apiVersion: "2015-05-01" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(available));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${RESOLVED_BASE}/getavailablebillingfeatures`);
  });
});
