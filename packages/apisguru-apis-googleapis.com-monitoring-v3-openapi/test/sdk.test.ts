import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

/** Every (METHOD, path) pair declared in specs/valid/apisguru-apis-googleapis.com-monitoring-v3-openapi.json. */
const SPEC_OPERATIONS: readonly string[] = [
  "GET /v3/uptimeCheckIps",
  "DELETE /v3/{name}",
  "GET /v3/{name}",
  "PATCH /v3/{name}",
  "PUT /v3/{name}",
  "GET /v3/{name}/alertPolicies",
  "POST /v3/{name}/alertPolicies",
  "POST /v3/{name}/collectdTimeSeries",
  "GET /v3/{name}/groups",
  "POST /v3/{name}/groups",
  "GET /v3/{name}/members",
  "GET /v3/{name}/metricDescriptors",
  "POST /v3/{name}/metricDescriptors",
  "GET /v3/{name}/monitoredResourceDescriptors",
  "GET /v3/{name}/notificationChannelDescriptors",
  "GET /v3/{name}/notificationChannels",
  "POST /v3/{name}/notificationChannels",
  "GET /v3/{name}/timeSeries",
  "POST /v3/{name}/timeSeries",
  "POST /v3/{name}/timeSeries:createService",
  "POST /v3/{name}/timeSeries:query",
  "POST /v3/{name}:getVerificationCode",
  "POST /v3/{name}:sendVerificationCode",
  "POST /v3/{name}:verify",
  "GET /v3/{parent}/serviceLevelObjectives",
  "POST /v3/{parent}/serviceLevelObjectives",
  "GET /v3/{parent}/services",
  "POST /v3/{parent}/services",
  "GET /v3/{parent}/snoozes",
  "POST /v3/{parent}/snoozes",
  "GET /v3/{parent}/uptimeCheckConfigs",
  "POST /v3/{parent}/uptimeCheckConfigs",
];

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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

describe("endpoint manifests", () => {
  test("SDK_ENDPOINTS covers 100% of the OpenAPI operations", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([...SPEC_OPERATIONS]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("MCP_TOOLS covers 100% of the OpenAPI operations with schemas and handlers", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([...SPEC_OPERATIONS]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
  });
});

describe("OrchidClient", () => {
  test("listUptimeCheckIps performs a GET with pagination params", async () => {
    const payload = { uptimeCheckIps: [{ region: "USA", ipAddress: "1.2.3.4" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listUptimeCheckIps({ pageSize: 10, pageToken: "tok" });
    expect(result.uptimeCheckIps?.[0]?.ipAddress).toBe("1.2.3.4");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://monitoring.googleapis.com");
    expect(url.pathname).toBe("/v3/uptimeCheckIps");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("tok");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are URL-encoded for getServiceLevelObjective", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "slo" }));
    const client = createClient({ fetch, accessToken: "token-123" });
    await client.getServiceLevelObjective("projects/p1/services/s1/serviceLevelObjectives/o1", { view: "FULL" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/projects%2Fp1%2Fservices%2Fs1%2FserviceLevelObjectives%2Fo1");
    expect(url.searchParams.get("view")).toBe("FULL");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("patchServiceLevelObjective sends a JSON body with the update mask", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "slo", goal: 0.99 }));
    const client = new OrchidClient({ fetch });
    const result = await client.patchServiceLevelObjective(
      "projects/p1/services/s1/serviceLevelObjectives/o1",
      { goal: 0.99 },
      { updateMask: "goal" }
    );
    expect(result.goal).toBe(0.99);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ goal: 0.99 });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("updateMask")).toBe("goal");
  });

  test("listTimeSeries maps dotted query names and repeats group-by fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ timeSeries: [] }));
    const client = new OrchidClient({ fetch, apiKey: "api-key" });
    await client.listTimeSeries("projects/p1", {
      filter: 'metric.type = "compute.googleapis.com/instance/cpu/usage_time"',
      intervalEndTime: "2024-01-01T00:00:00Z",
      intervalStartTime: "2023-12-31T00:00:00Z",
      aggregationGroupByFields: ["resource.type", "metric.type"],
      aggregationPerSeriesAligner: "ALIGN_MEAN",
      view: "FULL",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/projects%2Fp1/timeSeries");
    expect(url.searchParams.get("interval.endTime")).toBe("2024-01-01T00:00:00Z");
    expect(url.searchParams.get("interval.startTime")).toBe("2023-12-31T00:00:00Z");
    expect(url.searchParams.getAll("aggregation.groupByFields")).toEqual(["resource.type", "metric.type"]);
    expect(url.searchParams.get("aggregation.perSeriesAligner")).toBe("ALIGN_MEAN");
    expect(url.searchParams.get("view")).toBe("FULL");
    expect(url.searchParams.get("key")).toBe("api-key");
  });

  test("deleteServiceLevelObjective issues a DELETE with the force flag", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.deleteServiceLevelObjective("projects/p1/services/s1/serviceLevelObjectives/o1", { force: true });
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("force")).toBe("true");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: 429 } }, 429, { "Retry-After": "0" }) : json({ services: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listServices("projects/p1");
    expect(result.services).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 503 } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listSnoozes("projects/p1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503 } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 401 } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listGroups("projects/p1")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listUptimeCheckIps()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listUptimeCheckIps({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols, cross-origin paths and traversal", async () => {
    const ftp = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftp.buildUrl("/v3/uptimeCheckIps")).toThrow("Unsupported protocol");
    const traversal = new OrchidClient();
    expect(() => traversal.buildUrl("/v3/../admin")).toThrow("Path traversal");
    await expect(traversal.getServiceLevelObjective("")).rejects.toThrow("must not be empty");
  });
});

describe("MCP server", () => {
  test("uptime_check_ips_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ uptimeCheckIps: [{ ipAddress: "9.9.9.9" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "uptime_check_ips_list");
    if (!tool) {
      throw new Error("uptime_check_ips_list tool missing");
    }
    const result = await tool.handler({ pageSize: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"uptimeCheckIps":[{"ipAddress":"9.9.9.9"}]}');
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("5");
  });

  test("verify handler forwards the code and validates input", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p1/notificationChannels/c1" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("notification_channels_verify", {
      name: "projects/p1/notificationChannels/c1",
      code: "G-123456",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ code: "G-123456" });
    const invalid = await server.callTool("notification_channels_verify", { name: "x" });
    expect(invalid.isError).toBe(true);
  });

  test("handlers report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 403 } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("services_create", {
      parent: "projects/p1",
      body: { displayName: "svc" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SPEC_OPERATIONS.length);
  });
});
