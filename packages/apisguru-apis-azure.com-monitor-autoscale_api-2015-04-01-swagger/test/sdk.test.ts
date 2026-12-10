import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type AutoscaleSettingResource,
  type FetchLike,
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
    calls.push({
      url: url.toString(),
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

const SUB = "b67f7fec-69fc-4974-9099-a26bd6ffeda3";
const RG = "TestingMetricsScaleSet";
const SETTING = "MySetting";

const sampleSetting: AutoscaleSettingResource = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/microsoft.insights/autoscalesettings/${SETTING}`,
  name: SETTING,
  type: "Microsoft.Insights/autoscaleSettings",
  location: "West US",
  properties: {
    enabled: true,
    name: SETTING,
    profiles: [
      {
        name: "default",
        capacity: { minimum: "1", maximum: "10", default: "1" },
        rules: [
          {
            metricTrigger: {
              metricName: "Percentage CPU",
              metricResourceUri: "/subscriptions/x/resourceGroups/y",
              operator: "GreaterThan",
              statistic: "Average",
              threshold: 10,
              timeAggregation: "Average",
              timeGrain: "PT1M",
              timeWindow: "PT5M",
            },
            scaleAction: { cooldown: "PT5M", direction: "Increase", type: "ChangeCount", value: "1" },
          },
        ],
      },
    ],
    targetResourceUri: "/subscriptions/x/resourceGroups/y/providers/Microsoft.Compute/virtualMachineScaleSets/z",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/microsoft.insights/autoscalesettings",
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/autoscalesettings",
      "DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/autoscalesettings/{autoscaleSettingName}",
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/autoscalesettings/{autoscaleSettingName}",
      "PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/autoscalesettings/{autoscaleSettingName}",
      "PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/autoscalesettings/{autoscaleSettingName}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listBySubscription hits the subscription collection path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [sampleSetting] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.listBySubscription();
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      `https://management.azure.com/subscriptions/${SUB}/providers/microsoft.insights/autoscalesettings?api-version=2015-04-01`
    );
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listByResourceGroup forwards the resource group and api version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [], nextLink: "https://next" }));
    const client = createClient({ fetch, subscriptionId: SUB });
    const result = await client.listByResourceGroup({
      resourceGroupName: RG,
      apiVersion: "2015-04-01",
    });
    expect(result.nextLink).toBe("https://next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourcegroups/${RG}/providers/microsoft.insights/autoscalesettings`
    );
    expect(url.searchParams.get("api-version")).toBe("2015-04-01");
  });

  test("getSetting encodes path segments and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleSetting));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, accessToken: "token-value" });
    const result = await client.getSetting({
      resourceGroupName: "rg one",
      autoscaleSettingName: "setting/two",
    });
    expect(result.name).toBe(SETTING);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourcegroups/rg%20one/providers/microsoft.insights/autoscalesettings/setting%2Ftwo`
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("createOrUpdateSetting PUTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleSetting, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.createOrUpdateSetting(
      { resourceGroupName: RG, autoscaleSettingName: SETTING },
      sampleSetting
    );
    expect(result.location).toBe("West US");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(sampleSetting);
  });

  test("updateSetting PATCHes a partial resource", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleSetting));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.updateSetting(
      { resourceGroupName: RG, autoscaleSettingName: SETTING },
      { tags: { env: "test" } }
    );
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { env: "test" } });
  });

  test("deleteSetting resolves on 204 no content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(
      client.deleteSetting({ resourceGroupName: RG, autoscaleSettingName: SETTING })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listBySubscription()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listBySubscription().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 3 });
    await expect(client.listBySubscription()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 0 });
    await expect(client.listBySubscription()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB, maxRetries: 0 });
    await expect(
      client.listBySubscription({}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const noSubscription = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => noSubscription.buildUrl("/subscriptions")).not.toThrow();
    expect(noSubscription.listBySubscription()).rejects.toThrow(
      "Missing required path parameter: subscriptionId"
    );
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB,
      headers: { "X-Trace": "abc\r\nInjected: yes" },
    });
    await expect(client.listBySubscription()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_by_subscription handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [sampleSetting] }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "autoscale_settings_list_by_subscription");
    if (!tool) {
      throw new Error("autoscale_settings_list_by_subscription tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    const payload = JSON.parse(result.content[0]?.text ?? "{}");
    expect(payload.value).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
  });

  test("get handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("autoscale_settings_get", { resourceGroupName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("autoscale_settings_get", {
      resourceGroupName: RG,
      autoscaleSettingName: SETTING,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create_or_update handler forwards the validated body", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleSetting, 200));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const result = await server.callTool("autoscale_settings_create_or_update", {
      resourceGroupName: RG,
      autoscaleSettingName: SETTING,
      body: { location: "West US", properties: { profiles: [] } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "West US",
      properties: { profiles: [] },
    });
  });

  test("delete handler returns a text confirmation", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const result = await server.callTool("autoscale_settings_delete", {
      resourceGroupName: RG,
      autoscaleSettingName: SETTING,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("deleted");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
