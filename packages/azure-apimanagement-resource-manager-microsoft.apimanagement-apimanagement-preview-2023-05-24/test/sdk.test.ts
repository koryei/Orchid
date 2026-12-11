import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  AzureApiManagementClient,
  MCP_TOOLS,
  OrchidHttpError,
  SDK_ENDPOINTS,
  createMcpTools,
  type McpTool,
} from "../src/index";

const received: string[] = [];
let server: ReturnType<typeof Bun.serve>;
let client: AzureApiManagementClient;
let tools: McpTool[];

const baseQuery = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "svc-1",
  filter: "timestamp ge datetime'2024-01-01'",
};

function toolByName(list: McpTool[], name: string): McpTool {
  const found = list.find((tool) => tool.name === name);
  if (!found) throw new Error(`tool not found: ${name}`);
  return found;
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      received.push(`${url.pathname}${url.search}`);
      if (url.searchParams.get("$filter") === "boom") {
        return new Response(JSON.stringify({ error: { code: "BadRequest" } }), {
          status: 400,
          statusText: "Bad Request",
          headers: { "content-type": "application/json" },
        });
      }
      if (url.pathname.endsWith("/byRequest")) {
        return new Response("", { status: 200, headers: { "content-type": "application/json" } });
      }
      const kind = url.pathname.split("/").pop();
      return Response.json({ value: [{ kind, count: 1 }], nextLink: null });
    },
  });
  client = new AzureApiManagementClient({ baseUrl: server.url.origin, subscriptionId: "sub-1" });
  tools = createMcpTools(client);
});

afterAll(() => {
  server.stop(true);
});

describe("AzureApiManagementClient", () => {
  test("exposes one SDK endpoint per OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(8);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.method === "GET")).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.path)).size).toBe(8);
  });

  test("builds an absolute URL with encoded path parameters and OData query options", () => {
    const url = client.buildUrl("byApi", { ...baseQuery, top: 10, skip: 5, orderBy: "callCountSuccess" });
    expect(url.startsWith(`${server.url.origin}/subscriptions/sub-1/resourceGroups/rg-1`)).toBe(true);
    const parsed = new URL(url);
    expect(parsed.pathname.endsWith("/service/svc-1/reports/byApi")).toBe(true);
    expect(parsed.searchParams.get("$top")).toBe("10");
    expect(parsed.searchParams.get("$skip")).toBe("5");
    expect(parsed.searchParams.get("$orderby")).toBe("callCountSuccess");
    expect(parsed.searchParams.get("api-version")).toBe("2023-05-01-preview");
  });

  test("rejects a query without a subscription id", () => {
    const bare = new AzureApiManagementClient({ baseUrl: server.url.origin });
    const query = { resourceGroupName: "rg-1", serviceName: "svc-1", filter: "timestamp ge 1" };
    expect(() => bare.buildUrl("byGeo", query)).toThrow("subscriptionId is required");
  });

  test("listByApi performs real HTTP and parses JSON", async () => {
    const result = await client.listByApi<{ value: Array<{ kind: string }> }>(baseQuery);
    expect(result.value[0]?.kind).toBe("byApi");
    expect(received.some((entry) => entry.includes("/reports/byApi?"))).toBe(true);
  });

  test("listByTime forwards the ISO 8601 interval", async () => {
    await client.listByTime({ ...baseQuery, interval: "PT15M" });
    const last = received[received.length - 1] ?? "";
    expect(last).toContain("interval=PT15M");
  });

  test("returns undefined for an empty response body", async () => {
    const result = await client.listByRequest(baseQuery);
    expect(result).toBeUndefined();
  });

  test("throws OrchidHttpError with status and body on failure", async () => {
    let caught: unknown;
    try {
      await client.listBySubscription({ ...baseQuery, filter: "boom" });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(OrchidHttpError);
    const httpError = caught as OrchidHttpError;
    expect(httpError.status).toBe(400);
    expect(httpError.body).toContain("BadRequest");
  });

  test("honours an already aborted signal", async () => {
    const controller = new AbortController();
    controller.abort();
    let caught: unknown;
    try {
      await client.listByProduct({ ...baseQuery, signal: controller.signal });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Error);
  });
});

describe("MCP tools", () => {
  test("each tool has a strict Zod schema and a handler", () => {
    expect(tools.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of tools) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("tool schemas reject unknown keys and missing required fields", () => {
    const tool = toolByName(tools, "reports_list_by_api");
    expect(tool.inputSchema.safeParse(baseQuery).success).toBe(true);
    expect(tool.inputSchema.safeParse({ ...baseQuery, unexpected: 1 }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ resourceGroupName: "rg-1" }).success).toBe(false);
  });

  test("byTime tool requires a valid ISO 8601 duration", () => {
    const tool = toolByName(tools, "reports_list_by_time");
    expect(tool.inputSchema.safeParse({ ...baseQuery, interval: "PT15M" }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ ...baseQuery, interval: "15 minutes" }).success).toBe(false);
  });

  test("handlers call the SDK and return text content", async () => {
    const tool = toolByName(tools, "reports_list_by_geo");
    const parsed = tool.inputSchema.parse(baseQuery);
    const result = await tool.handler(parsed);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.type).toBe("text");
    expect(result.content[0]?.text).toContain("byGeo");
  });

  test("handlers report API failures as isError results", async () => {
    const tool = toolByName(tools, "reports_list_by_user");
    const result = await tool.handler({ ...baseQuery, filter: "boom" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("HTTP 400");
  });

  test("default MCP_TOOLS are wired without a client argument", () => {
    expect(MCP_TOOLS.length).toBe(8);
    expect(MCP_TOOLS.every((tool) => tool.path.includes("/reports/"))).toBe(true);
  });
});
