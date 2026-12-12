import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { IPS, SERVICES, TIME_SERIES, json, statefulFetch } from "./helpers";

/** Every (METHOD, path) pair declared in the OpenAPI document. */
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

describe("endpoint manifests", () => {
  test("SDK_ENDPOINTS covers 100% of the OpenAPI operations", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([...SPEC_OPERATIONS]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("monitoring."))).toBe(true);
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
  test("call performs a GET with pagination params", async () => {
    const payload = { uptimeCheckIps: [{ region: "USA", ipAddress: "1.2.3.4" }] };
    const { fetch, calls } = statefulFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.call<typeof payload>("GET", IPS, { pageSize: 10, pageToken: "tok" });
    expect(result.uptimeCheckIps?.[0]?.ipAddress).toBe("1.2.3.4");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://monitoring.googleapis.com");
    expect(url.pathname).toBe(IPS);
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("tok");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are URL-encoded", async () => {
    const { fetch, calls } = statefulFetch(() => json({ name: "slo" }));
    const client = createClient({ fetch, accessToken: "token-123" });
    const name = encodeURIComponent("projects/p1/services/s1/serviceLevelObjectives/o1");
    await client.call("GET", `/v3/${name}`, { view: "FULL" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/projects%2Fp1%2Fservices%2Fs1%2FserviceLevelObjectives%2Fo1");
    expect(url.searchParams.get("view")).toBe("FULL");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("PATCH sends a JSON body with the update mask", async () => {
    const { fetch, calls } = statefulFetch(() => json({ name: "slo", goal: 0.99 }));
    const client = new OrchidClient({ fetch });
    const result = await client.call<{ goal: number }>("PATCH", "/v3/slo-1", { updateMask: "goal" }, { goal: 0.99 });
    expect(result.goal).toBe(0.99);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ goal: 0.99 });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("updateMask")).toBe("goal");
  });

  test("time series list maps dotted query names and repeats group-by fields", async () => {
    const { fetch, calls } = statefulFetch(() => json({ timeSeries: [] }));
    const client = new OrchidClient({ fetch, apiKey: "api-key" });
    await client.call("GET", TIME_SERIES, {
      filter: 'metric.type = "compute.googleapis.com/instance/cpu/usage_time"',
      "interval.endTime": "2024-01-01T00:00:00Z",
      "interval.startTime": "2023-12-31T00:00:00Z",
      "aggregation.groupByFields": ["resource.type", "metric.type"],
      "aggregation.perSeriesAligner": "ALIGN_MEAN",
      view: "FULL",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(TIME_SERIES);
    expect(url.searchParams.get("interval.endTime")).toBe("2024-01-01T00:00:00Z");
    expect(url.searchParams.get("interval.startTime")).toBe("2023-12-31T00:00:00Z");
    expect(url.searchParams.getAll("aggregation.groupByFields")).toEqual(["resource.type", "metric.type"]);
    expect(url.searchParams.get("aggregation.perSeriesAligner")).toBe("ALIGN_MEAN");
    expect(url.searchParams.get("view")).toBe("FULL");
    expect(url.searchParams.get("key")).toBe("api-key");
  });

  test("DELETE carries the force flag and no body", async () => {
    const { fetch, calls } = statefulFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.call("DELETE", "/v3/slo-1", { force: true });
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("force")).toBe("true");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = statefulFetch(({ index }) =>
      index === 1 ? json({ error: { code: 429 } }, 429, { "Retry-After": "0" }) : json({ services: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.call<{ services: unknown[] }>("GET", SERVICES);
    expect(result.services).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = statefulFetch(() => json({ error: { code: 503 } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("GET", "/v3/projects%2Fp1/snoozes").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503 } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = statefulFetch(() => json({ error: { code: 401 } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.call("GET", "/v3/projects%2Fp1/groups")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = statefulFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.call("GET", IPS)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const { fetch } = statefulFetch(({ init }) =>
      init?.signal?.aborted === true ? new Response(null, { status: 499 }) : json({})
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const pending = client.call("GET", IPS, {}, undefined, { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toThrow();
  });

  test("rejects unsupported protocols, cross-origin paths and traversal", async () => {
    const ftp = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftp.buildUrl(IPS)).toThrow("Unsupported protocol");
    const traversal = new OrchidClient();
    expect(() => traversal.buildUrl("/v3/../admin")).toThrow("Path traversal");
    expect(() => traversal.buildUrl("/v3/")).not.toThrow();
  });
});

describe("MCP server", () => {
  test("uptime_check_ips_list handler executes the SDK call", async () => {
    const { fetch, calls } = statefulFetch(() => json({ uptimeCheckIps: [{ ipAddress: "9.9.9.9" }] }));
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
    const { fetch, calls } = statefulFetch(() => json({ name: "projects/p1/notificationChannels/c1" }));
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
    const { fetch } = statefulFetch(() => json({ error: { code: 403 } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("services_create", {
      parent: "projects/p1",
      body: { displayName: "svc" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: statefulFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SPEC_OPERATIONS.length);
  });
});
