import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type BillingResponseListResult,
  type CapabilitiesResult,
  type FetchLike,
  type UsagesListResult,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
const LOCATION = "West US";
const LOCATION_ENCODED = "West%20US";
const LOCATION_BASE = `/subscriptions/${SUB_ID}/providers/Microsoft.HDInsight/locations/${LOCATION_ENCODED}`;
const LOCATION_PARAMS = { subscriptionId: SUB_ID, location: LOCATION } as const;

const BILLING: BillingResponseListResult = {
  billingResources: [
    {
      region: "East US 2",
      billingMeters: [{ meter: "meter-guid", meterParameter: "default", unit: "CoreHours" }],
      diskBillingMeters: [{ diskRpMeter: "disk-guid", sku: "All", tier: "Standard" }],
    },
  ],
  vmSizeFilters: [{ filterMode: "Exclude", nodeTypes: ["HeadNodeRole"], regions: ["West US"] }],
  vmSizes: ["A5", "A6", "A7"],
};

const CAPABILITIES: CapabilitiesResult = {
  features: ["CLUSTER_RESIZE", "DATALAKE"],
  quota: {
    cores_used: 24,
    max_cores_allowed: 3000,
    regionalQuotas: [{ cores_available: 1000, cores_used: 24, region_name: "East US" }],
  },
  regions: { iaas: { available: ["EAST US", "WEST US"] } },
  versions: { iaas: { available: [{ friendlyName: "3.5", isDefault: "true" }] } },
  vmSize_filters: [{ FilterMode: "Exclude", vmsizes: ["A5"] }],
  vmSizes: { iaas: { available: ["A5", "A6"] } },
};

const USAGES: UsagesListResult = {
  value: [{ currentValue: 0, limit: 5000, name: { localizedValue: "Cores", value: "cores" }, unit: "Count" }],
};

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url, method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.HDInsight/locations/{location}/billingSpecs`,
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.HDInsight/locations/{location}/capabilities`,
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.HDInsight/locations/{location}/usages`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId))).toEqual(
      new Set(["Locations_ListBillingSpecs", "Locations_GetCapabilities", "Locations_ListUsages"])
    );
  });
});

describe("OrchidClient", () => {
  test("listBillingSpecs hits the billingSpecs path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(BILLING));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.listBillingSpecs(LOCATION_PARAMS);
    expect(result).toEqual(BILLING);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(`${LOCATION_BASE}/billingSpecs`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("getCapabilities interpolates the subscription and location into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(CAPABILITIES));
    const client = new OrchidClient({ fetch });
    const result = await client.getCapabilities(LOCATION_PARAMS);
    expect(result.quota?.max_cores_allowed).toBe(3000);
    expect(calls[0]?.url.pathname).toBe(`${LOCATION_BASE}/capabilities`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-06-01-preview");
  });

  test("listUsages returns the typed usage list and honours an apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json(USAGES));
    const client = createClient({ fetch });
    const result = await client.listUsages(LOCATION_PARAMS, { apiVersion: "2017-01-01" });
    expect(result.value?.[0]?.limit).toBe(5000);
    expect(result.value?.[0]?.name?.value).toBe("cores");
    expect(calls[0]?.url.pathname).toBe(`${LOCATION_BASE}/usages`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2017-01-01");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(CAPABILITIES)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCapabilities(LOCATION_PARAMS)).resolves.toEqual(CAPABILITIES);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listUsages(LOCATION_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listBillingSpecs(LOCATION_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getCapabilities(LOCATION_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/servers")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection from caller supplied headers", async () => {
    const { fetch } = mockFetch(() => json(USAGES));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nX-Injected: 1" }, maxRetries: 0 });
    await expect(client.listUsages(LOCATION_PARAMS)).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listUsages(LOCATION_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(USAGES));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.listUsages(LOCATION_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`))).toEqual(
      new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`))
    );
  });

  test("locations_get_capabilities handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(CAPABILITIES));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "locations_get_capabilities");
    if (!tool) {
      throw new Error("locations_get_capabilities tool missing");
    }
    const result = await tool.handler(LOCATION_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CAPABILITIES));
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("locations_list_usages", { subscriptionId: SUB_ID });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("locations_list_usages", LOCATION_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("billingSpecs and usages tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) => json(url.pathname.endsWith("/usages") ? USAGES : BILLING));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const billing = await server.callTool("locations_list_billing_specs", LOCATION_PARAMS);
    expect(billing.isError).toBeUndefined();
    const usages = await server.callTool("locations_list_usages", LOCATION_PARAMS);
    expect(usages.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${LOCATION_BASE}/billingSpecs`,
      `${LOCATION_BASE}/usages`,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-azure.com-hdinsight-locations-2018-06-01-preview-swagger");
  });
});
