import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import {
  ApiError,
  MCP_TOOLS,
  MonitorBaselineClient,
  SDK_ENDPOINTS,
  createMcpServer,
  createMcpTools,
  resourcePath,
} from "../src/index.js";

interface RecordedRequest {
  method: string;
  url: URL;
  authorization: string | null;
}

const RESOURCE = "subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Compute/virtualMachines/vm-1";
const BASELINE_SUFFIX = "/providers/microsoft.insights/baseline";

const BASELINE_PAYLOAD = {
  id: `/${RESOURCE}${BASELINE_SUFFIX}/PercentageCpu`,
  name: { value: "PercentageCpu", localizedValue: "PercentageCpu" },
  properties: {
    aggregation: "Average",
    interval: "PT1H",
    timespan: "2017-04-14T02:20:00Z/2017-04-14T04:20:00Z",
    baseline: [{ sensitivity: "Low", lowThresholds: [30], highThresholds: [90.3453] }],
  },
  type: "Microsoft.Insights/baseline",
};

let server: ReturnType<typeof Bun.serve>;
let baseUrl: string;
let requests: RecordedRequest[];
let validToken: string;

beforeEach(() => {
  requests = [];
  validToken = "initial-token";
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      const authorization = request.headers.get("authorization");
      requests.push({ method: request.method, url, authorization });
      if (!url.pathname.includes(BASELINE_SUFFIX)) {
        return new Response(JSON.stringify({ code: "NotFound", message: "Unknown path" }), { status: 404 });
      }
      if (url.searchParams.get("$filter") === "boom") {
        return new Response(JSON.stringify({ code: "BadRequest", message: "Invalid timespan" }), {
          status: 400,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.searchParams.get("$filter") === "expired" && authorization !== `Bearer ${validToken}`) {
        return new Response(JSON.stringify({ code: "ExpiredAuthenticationToken", message: "Token expired" }), {
          status: 401,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.searchParams.get("$filter") === "unparseable") {
        return new Response("not-json", { status: 200, headers: { "content-type": "application/json" } });
      }
      return new Response(JSON.stringify(BASELINE_PAYLOAD), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterEach(() => {
  server.stop(true);
});

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(2);
    expect(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)).toEqual([
      "GET /{resourceUri}/providers/microsoft.insights/baseline",
      "GET /{resourceUri}/providers/microsoft.insights/baseline/{metricName}",
    ]);
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).toEqual(["Baseline_Get", "MetricBaseline_Get"]);
  });

  test("resourcePath normalizes leading and trailing slashes", () => {
    expect(resourcePath(`/${RESOURCE}/`)).toBe(`/${RESOURCE}`);
    expect(resourcePath(RESOURCE)).toBe(`/${RESOURCE}`);
    expect(() => resourcePath("   ")).toThrow();
  });
});

describe("MonitorBaselineClient", () => {
  test("getBaseline issues GET with api-version and bearer auth", async () => {
    const client = new MonitorBaselineClient({ baseUrl, token: "initial-token" });
    const result = await client.getBaseline(RESOURCE, { metricNames: "PercentageCpu", timespan: "a/b" });
    expect(result.properties?.aggregation).toBe("Average");
    expect(requests).toHaveLength(1);
    const recorded = requests[0];
    expect(recorded?.method).toBe("GET");
    expect(recorded?.url.pathname).toBe(`/${RESOURCE}${BASELINE_SUFFIX}`);
    expect(recorded?.url.searchParams.get("api-version")).toBe("2018-09-01");
    expect(recorded?.url.searchParams.get("metricnames")).toBe("PercentageCpu");
    expect(recorded?.url.searchParams.get("timespan")).toBe("a/b");
    expect(recorded?.authorization).toBe("Bearer initial-token");
  });

  test("getMetricBaseline encodes the metric name and passes filter", async () => {
    const client = new MonitorBaselineClient({ baseUrl });
    await client.getMetricBaseline(RESOURCE, "Percentage Cpu", { filter: "name eq 'cpu'", resultType: "Metadata" });
    const recorded = requests[0];
    expect(recorded?.url.pathname).toBe(`/${RESOURCE}${BASELINE_SUFFIX}/Percentage%20Cpu`);
    expect(recorded?.url.searchParams.get("$filter")).toBe("name eq 'cpu'");
    expect(recorded?.url.searchParams.get("resultType")).toBe("Metadata");
    expect(recorded?.authorization).toBeNull();
  });

  test("maps error responses to ApiError with code, status and message", async () => {
    const client = new MonitorBaselineClient({ baseUrl });
    await expect(client.getBaseline(RESOURCE, { filter: "boom" })).rejects.toBeInstanceOf(ApiError);
    try {
      await client.getBaseline(RESOURCE, { filter: "boom" });
    } catch (error) {
      const apiError = error as ApiError;
      expect(apiError.status).toBe(400);
      expect(apiError.code).toBe("BadRequest");
      expect(apiError.message).toBe("Invalid timespan");
    }
    expect(requests).toHaveLength(2);
  });

  test("tolerates non-JSON success bodies without throwing", async () => {
    const client = new MonitorBaselineClient({ baseUrl });
    const result = await client.getBaseline(RESOURCE, { filter: "unparseable" });
    expect(result).toBeUndefined();
  });

  test("oauth refresh: retried request carries the rotated token", async () => {
    const client = new MonitorBaselineClient({ baseUrl, token: "stale-token" });
    await expect(client.getBaseline(RESOURCE, { filter: "expired" })).rejects.toBeInstanceOf(ApiError);
    client.setToken(validToken);
    const second = await client.getBaseline(RESOURCE, { filter: "expired" });
    expect(second.properties?.interval).toBe("PT1H");
    expect(requests.map((request) => request.authorization)).toEqual(["Bearer stale-token", "Bearer initial-token"]);
  });

  test("aborts in-flight requests through AbortController", async () => {
    const controller = new AbortController();
    controller.abort(new Error("cancelled"));
    const client = new MonitorBaselineClient({ baseUrl });
    await expect(client.getBaseline(RESOURCE, {}, controller.signal)).rejects.toThrow();
  });

  test("rejects empty metric names before dispatching", () => {
    const client = new MonitorBaselineClient({ baseUrl });
    expect(() => client.getMetricBaseline(RESOURCE, "  ")).toThrow("metricName must not be empty");
    expect(requests).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict schemas", () => {
    expect(MCP_TOOLS).toHaveLength(2);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
      expect(tool.inputSchema.safeParse({ resourceUri: "" }).success).toBe(false);
    }
    const baselineTool = MCP_TOOLS.find((tool) => tool.operationId === "Baseline_Get");
    expect(baselineTool?.inputSchema.safeParse({ resourceUri: RESOURCE }).success).toBe(true);
    const metricTool = MCP_TOOLS.find((tool) => tool.operationId === "MetricBaseline_Get");
    expect(metricTool?.inputSchema.safeParse({ resourceUri: RESOURCE }).success).toBe(false);
    expect(metricTool?.inputSchema.safeParse({ resourceUri: RESOURCE, metricName: "PercentageCpu" }).success).toBe(true);
    expect(
      metricTool?.inputSchema.safeParse({ resourceUri: RESOURCE, metricName: "x", resultType: "Bogus" }).success
    ).toBe(false);
  });

  test("callTool invokes the SDK handler and returns JSON content", async () => {
    const mcp = createMcpServer({ baseUrl, token: "initial-token" });
    const result = await mcp.callTool("monitor_baseline_get", { resourceUri: RESOURCE, aggregation: "Average" });
    expect(result.isError).toBeUndefined();
    const text = result.content[0]?.text ?? "{}";
    expect(JSON.parse(text).properties.aggregation).toBe("Average");
    expect(requests[0]?.url.searchParams.get("aggregation")).toBe("Average");
  });

  test("callTool routes metric baseline requests and reports unknown tools", async () => {
    const tools = createMcpTools({ baseUrl });
    const metricTool = tools.find((tool) => tool.operationId === "MetricBaseline_Get");
    expect(metricTool).toBeDefined();
    const result = await metricTool?.handler({ resourceUri: RESOURCE, metricName: "PercentageCpu" });
    expect(result?.isError).toBeUndefined();
    expect(requests[0]?.url.pathname.endsWith("/baseline/PercentageCpu")).toBe(true);

    const mcp = createMcpServer({ baseUrl });
    const unknown = await mcp.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(mcp.listTools().map((tool) => tool.name)).toEqual(["monitor_baseline_get", "monitor_metric_baseline_get"]);
  });

  test("callTool returns an error result when the upstream call fails", async () => {
    const mcp = createMcpServer({ baseUrl });
    const result = await mcp.callTool("monitor_baseline_get", { resourceUri: RESOURCE, filter: "boom" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Invalid timespan");
  });

  test("callTool rejects schema-invalid arguments", async () => {
    const mcp = createMcpServer({ baseUrl });
    await expect(mcp.callTool("monitor_baseline_get", { resourceUri: "" })).rejects.toThrow();
    expect(requests).toHaveLength(0);
  });
});
