import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: URL;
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
      url,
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

const SUB_ID = "subid";
const LOCATION = "West US";
const BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.HDInsight/locations/{location}";

const BILLING = {
  billingResources: [
    { billingMeters: [], diskBillingMeters: [], region: "East US 2" },
    {
      billingMeters: [{ meter: "11111111-1111-1111-1111-111111111111", meterParameter: "default", unit: "CoreHours" }],
      diskBillingMeters: [{ diskRpMeter: "11111111-1111-1111-1111-111111111111", sku: "All", tier: "Standard" }],
      region: "default",
    },
  ],
  vmSizeFilters: [{ filterMode: "Exclude" }],
  vmSizes: ["A5", "A6", "A7"],
} as const;

const CAPABILITIES = {
  features: ["DATALAKE", "RMHA", "SPARK_2_1"],
  quota: {
    cores_used: 0,
    max_cores_allowed: 3000,
    regionalQuotas: [{ cores_available: 1000, cores_used: 24, region_name: "East US" }],
  },
  regions: { iaas: { available: ["EAST US"] }, paas: { available: ["EAST US"] } },
  versions: { iaas: { available: [{ friendlyName: "3.5", isDefault: "true" }] } },
  vmSize_filters: [{ ClusterFlavors: ["Sandbox"], FilterMode: "Exclude", vmsizes: ["A5"] }],
  vmSizes: { iaas: { available: ["A5"] }, paas: { available: ["A5"] } },
};

const USAGES = {
  value: [{ currentValue: 0, limit: 5000, name: { localizedValue: "Cores", value: "cores" }, unit: "Count" }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `GET ${BASE}/billingSpecs`,
      `GET ${BASE}/capabilities`,
      `GET ${BASE}/usages`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(3);
  });
});

describe("OrchidClient", () => {
  test("listBillingSpecs hits the billingSpecs path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(BILLING));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listBillingSpecs({ location: LOCATION });
    expect(result).toEqual(BILLING);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.HDInsight/locations/${encodeURIComponent(LOCATION)}/billingSpecs`
    );
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2015-03-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("getCapabilities returns typed capability metadata", async () => {
    const { fetch, calls } = mockFetch(() => json(CAPABILITIES));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.getCapabilities({ location: "East US 2" });
    expect(result.quota?.max_cores_allowed).toBe(3000);
    expect(result.versions?.iaas?.available?.[0]?.friendlyName).toBe("3.5");
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.HDInsight/locations/East%20US%202/capabilities`
    );
  });

  test("listUsages returns the usage list and forwards an api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json(USAGES));
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.listUsages({ location: LOCATION }, { apiVersion: "2015-03-01-preview" });
    expect(result.value?.[0]?.limit).toBe(5000);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2015-03-01-preview");
    expect(calls[0]?.url.pathname.endsWith("/usages")).toBe(true);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(CAPABILITIES)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCapabilities({ location: LOCATION })).resolves.toEqual(CAPABILITIES);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listUsages({ location: LOCATION }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getCapabilities({ location: LOCATION })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listBillingSpecs({ location: LOCATION })).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/locations")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listUsages({ location: LOCATION }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(USAGES));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.listUsages({ location: LOCATION });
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
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("locations_list_billing_specs handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(BILLING));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "locations_list_billing_specs");
    if (!tool) {
      throw new Error("locations_list_billing_specs tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID, location: LOCATION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(BILLING));
  });

  test("locations_get_capabilities validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("locations_get_capabilities", {
      subscriptionId: SUB_ID,
      location: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("locations_get_capabilities", {
      subscriptionId: SUB_ID,
      location: LOCATION,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("locations_list_usages dispatches to the usages endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json(USAGES));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const result = await server.callTool("locations_list_usages", { subscriptionId: SUB_ID, location: LOCATION });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value[0].limit).toBe(5000);
    expect(calls[0]?.url.pathname.endsWith("/usages")).toBe(true);
    expect(calls[0]?.method).toBe("GET");
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
