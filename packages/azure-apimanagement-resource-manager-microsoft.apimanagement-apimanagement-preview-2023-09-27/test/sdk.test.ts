import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  path: string;
  query: URLSearchParams;
  auth: string | null;
  accept: string | null;
}

const recorded: Recorded[] = [];
let hits = 0;
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

const SERVICE = "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/reports";
const TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/reports";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      recorded.push({
        path: url.pathname,
        query: url.searchParams,
        auth: request.headers.get("Authorization"),
        accept: request.headers.get("Accept"),
      });
      hits += 1;

      if (url.pathname.endsWith("/byTime") && !url.searchParams.get("interval")) {
        return Response.json({ error: { message: "interval is required" } }, { status: 400 });
      }
      if (url.pathname.endsWith("/byGeo") && hits === 3) {
        return Response.json({ error: { message: "slow down" } }, { status: 429, headers: { "Retry-After": "0" } });
      }
      if (url.pathname.endsWith("/byRequest")) {
        return new Response("{broken", { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (url.pathname.endsWith("/byProduct")) {
        return Response.json({ error: { message: "forbidden" } }, { status: 403 });
      }
      return Response.json({ value: [{ name: url.pathname }], nextLink: "" });
    },
  });
  baseUrl = `http://127.0.0.1:${String(server.port)}`;
});

afterAll(() => {
  server.stop(true);
});

function client(): OrchidClient {
  return new OrchidClient({ baseUrl, accessToken: "test-token", maxRetries: 1, baseDelayMs: 1 });
}

const pathParams = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(8);
    expect(new Set(keys).size).toBe(8);
    expect(keys).toContain(`GET ${TEMPLATE}/byApi`);
    expect(keys).toContain(`GET ${TEMPLATE}/byRequest`);
    expect(SDK_ENDPOINTS.every((entry) => entry.method === "GET" && entry.operationId.startsWith("Reports_"))).toBe(true);
  });
});

describe("OrchidClient against a live mock server", () => {
  test("listReportsByApi sends path, api-version, filter and auth header", async () => {
    recorded.length = 0;
    const result = await client().listReportsByApi({ ...pathParams, filter: "timestamp ge 2024-01-01", top: 5 });
    expect(recorded).toHaveLength(1);
    const call = recorded[0];
    expect(call?.path).toBe(`${SERVICE}/byApi`);
    expect(call?.query.get("api-version")).toBe("2023-09-01-preview");
    expect(call?.query.get("$filter")).toBe("timestamp ge 2024-01-01");
    expect(call?.query.get("$top")).toBe("5");
    expect(call?.auth).toBe("Bearer test-token");
    expect(call?.accept).toBe("application/json");
    expect(result.value?.[0]?.name).toBe(`${SERVICE}/byApi`);
  });

  test("listReportsByTime forwards the required interval", async () => {
    recorded.length = 0;
    const result = await client().listReportsByTime({
      ...pathParams,
      filter: "timestamp ge 2024-01-01",
      interval: "PT15M",
    });
    expect(recorded[0]?.query.get("interval")).toBe("PT15M");
    expect(result.nextLink).toBe("");
  });

  test("retries 429 responses honouring Retry-After", async () => {
    hits = 2;
    recorded.length = 0;
    const result = await client().listReportsByGeo({ ...pathParams, filter: "timestamp ge 2024-01-01" });
    expect(recorded).toHaveLength(2);
    expect(result.value).toHaveLength(1);
  });

  test("surfaces non-retryable HTTP errors as ApiError", async () => {
    const error = await client()
      .listReportsByProduct({ ...pathParams, filter: "timestamp ge 2024-01-01" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(403);
      expect(error.body).toEqual({ error: { message: "forbidden" } });
    }
  });

  test("rejects malformed JSON on a successful response", async () => {
    await expect(client().listReportsByRequest({ ...pathParams, filter: "apiId eq 1" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects unsupported protocols before any request", () => {
    const offline = createClient({ baseUrl: "ftp://example.test" });
    expect(() => offline.buildUrl("/reports")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
      expect(tool.inputSchema.safeParse({ ...pathParams, filter: "a", extra: 1 }).success).toBe(false);
    }
  });

  test("handler executes the SDK call through the mock server", async () => {
    recorded.length = 0;
    const tools = createMcpTools(client());
    const tool = tools.find((entry) => entry.name === "reports_list_by_subscription");
    if (!tool) {
      throw new Error("reports_list_by_subscription tool missing");
    }
    const result = await tool.handler({ ...pathParams, filter: "timestamp ge 2024-01-01", skip: 2 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("bySubscription");
    expect(recorded[0]?.query.get("$skip")).toBe("2");
  });

  test("byTime tool validates interval and reports HTTP failures as tool errors", async () => {
    const server = createMcpServer(client());
    const invalid = await server.callTool("reports_list_by_time", { ...pathParams, filter: "a" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("reports_list_by_time", { ...pathParams, filter: "a", interval: "PT15M" });
    expect(failure.isError).toBeUndefined();
    expect(server.listTools()).toHaveLength(8);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(client());
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});
