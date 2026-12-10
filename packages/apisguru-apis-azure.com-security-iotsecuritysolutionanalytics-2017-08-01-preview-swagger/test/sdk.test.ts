import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

const SUBSCRIPTION = "20ff7fc3-e762-44dd-bd96-b71116dcdc23";
const SCOPE = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: "MyGroup",
  solutionName: "default",
};

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(7);
    expect(keys).toContain(
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}/analyticsModels`
    );
    expect(keys).toContain(
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}/analyticsModels/default/aggregatedAlerts/{aggregatedAlertName}/dismiss`
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getAllAnalyticsModels hits analyticsModels with api-version", async () => {
    const models = { value: [{ id: "/analyticsModels/default", properties: { unhealthyDeviceCount: 3 } }] };
    const { fetch, calls } = mockFetch(() => json(models));
    const client = new OrchidClient({ fetch });
    const result = await client.getAllAnalyticsModels(SCOPE);
    expect(result).toEqual(models);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/MyGroup/providers/Microsoft.Security/iotSecuritySolutions/default/analyticsModels`
    );
    expect(url.searchParams.get("api-version")).toBe("2017-08-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getDefaultAnalyticsModel appends /default and forwards the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "default" }));
    const client = createClient({ fetch, accessToken: "secret-token" });
    const model = await client.getDefaultAnalyticsModel(SCOPE);
    expect(model).toEqual({ name: "default" });
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/analyticsModels/default")).toBe(true);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listAggregatedAlerts passes $top and encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.listAggregatedAlerts({ ...SCOPE, resourceGroupName: "My Group", top: 10 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("/resourceGroups/My%20Group/");
    expect(url.pathname.endsWith("/aggregatedAlerts")).toBe(true);
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("api-version")).toBe("2017-08-01-preview");
  });

  test("getAggregatedAlert interpolates the aggregated alert name", async () => {
    const alert = { name: "IoT_Bruteforce_Fail", properties: { count: 4 } };
    const { fetch, calls } = mockFetch(() => json(alert));
    const client = new OrchidClient({ fetch });
    const result = await client.getAggregatedAlert({
      ...SCOPE,
      aggregatedAlertName: "IoT_Bruteforce_Fail/2019-02-02",
    });
    expect(result).toEqual(alert);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/aggregatedAlerts/IoT_Bruteforce_Fail%2F2019-02-02")).toBe(
      true
    );
  });

  test("dismissAggregatedAlert issues POST and tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.dismissAggregatedAlert({ ...SCOPE, aggregatedAlertName: "alert-1" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/aggregatedAlerts/alert-1/dismiss")).toBe(true);
  });

  test("listAggregatedRecommendations and getAggregatedRecommendation decode payloads", async () => {
    const list = { value: [{ name: "OpenPortsOnDevice" }] };
    const single = { name: "OpenPortsOnDevice", properties: { healthyDevices: 10 } };
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/aggregatedRecommendations") ? json(list) : json(single)
    );
    const client = new OrchidClient({ fetch });
    expect(await client.listAggregatedRecommendations(SCOPE)).toEqual(list);
    expect(
      await client.getAggregatedRecommendation({ ...SCOPE, aggregatedRecommendationName: "OpenPortsOnDevice" })
    ).toEqual(single);
    expect(calls).toHaveLength(2);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAggregatedAlerts(SCOPE)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getDefaultAnalyticsModel(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getAllAnalyticsModels(SCOPE)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getDefaultAnalyticsModel(SCOPE)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getAllAnalyticsModels(SCOPE, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("blocks path traversal and unsupported protocols", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/analyticsModels")).toThrow("Unsupported protocol");
    const safeClient = new OrchidClient();
    await expect(
      safeClient.getAllAnalyticsModels({ ...SCOPE, solutionName: "../admin" })
    ).rejects.toThrow("Invalid path segment");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.listAggregatedAlerts(SCOPE)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(7);
    expect(new Set(keys).size).toBe(7);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("analytics tool handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "default" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "iot_security_solutions_analytics_get_all");
    if (!tool) {
      throw new Error("analytics tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"default\"}]}");
  });

  test("dismiss tool reports success and HTTP failures as tool errors", async () => {
    const okServer = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => new Response("", { status: 200 })).fetch })
    );
    const ok = await okServer.callTool("iot_security_solutions_analytics_aggregated_alert_dismiss", {
      ...SCOPE,
      aggregatedAlertName: "alert-1",
    });
    expect(ok.isError).toBeUndefined();

    const failing = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({}, 404)).fetch }));
    const failure = await failing.callTool("iot_security_solutions_analytics_aggregated_alert_get", {
      ...SCOPE,
      aggregatedAlertName: "missing",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("invalid input and unknown tools return error results", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const invalid = await server.callTool("iot_security_solutions_analytics_recommendations_list", {
      subscriptionId: SUBSCRIPTION,
    });
    expect(invalid.isError).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
