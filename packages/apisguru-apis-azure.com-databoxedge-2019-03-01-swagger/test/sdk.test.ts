import { afterAll, describe, expect, test } from "bun:test";
import {
  ENDPOINTS,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  OrchidApiError,
  buildMcpTools,
  createClient,
  findMcpTool,
  pathParameterNames,
} from "../src/index";

interface Recorded {
  method: string;
  pathname: string;
  search: string;
  authorization: string | null;
  contentType: string | null;
  body: string;
}

const recorded: Recorded[] = [];
const hits = new Map<string, number>();

const server = Bun.serve({
  port: 0,
  async fetch(req) {
    const url = new URL(req.url);
    const body = await req.text();
    recorded.push({
      method: req.method,
      pathname: url.pathname,
      search: url.search,
      authorization: req.headers.get("authorization"),
      contentType: req.headers.get("content-type"),
      body,
    });
    const key = `${req.method} ${url.pathname}`;
    hits.set(key, (hits.get(key) ?? 0) + 1);

    if (url.pathname.endsWith("/refresh")) {
      if ((hits.get(key) ?? 0) === 1) {
        return new Response("throttled", { status: 429, headers: { "retry-after": "0" } });
      }
      return Response.json({ refreshed: true, attempts: hits.get(key) });
    }
    if (url.pathname.endsWith("/dataBoxEdgeDevices/boom")) {
      return Response.json({ error: { code: "NotFound", message: "device boom missing" } }, { status: 404 });
    }
    if (url.pathname.endsWith("/operations")) {
      return Response.json({ value: [{ name: "Microsoft.DataBoxEdge/devices/read" }] });
    }
    return Response.json({ ok: true, method: req.method, pathname: url.pathname });
  },
});

const baseUrl = `http://127.0.0.1:${server.port}`;

afterAll(() => {
  server.stop(true);
});

describe("sdk", () => {
  test("SDK_ENDPOINTS mirrors the endpoint table with unique operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(ENDPOINTS.length);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(ENDPOINTS.length);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("pathParameterNames extracts templated parameters in order", () => {
    expect(pathParameterNames("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/x")).toEqual([
      "subscriptionId",
      "resourceGroupName",
    ]);
    expect(pathParameterNames("/providers/Microsoft.DataBoxEdge/operations")).toEqual([]);
  });

  test("GET fills path parameters, api-version and query", async () => {
    const client = createClient({ baseUrl, token: "secret-token" });
    const res = await client.request("GET", "/providers/Microsoft.DataBoxEdge/operations", {
      query: { "$expand": "details" },
    });
    expect(res.status).toBe(200);
    const last = recorded.at(-1);
    expect(last?.search).toContain("api-version=2019-03-01");
    expect(last?.search).toContain("expand=details");
    expect(last?.authorization).toBe("Bearer secret-token");
  });

  test("PUT serializes the request body as JSON", async () => {
    const client = createClient({ baseUrl });
    await client.call("Shares_CreateOrUpdate", {
      pathParams: { subscriptionId: "sub", resourceGroupName: "rg", deviceName: "dev", name: "share one" },
      body: { properties: { shareStatus: "Online" } },
    });
    const last = recorded.at(-1);
    expect(last?.method).toBe("PUT");
    expect(last?.pathname).toContain("/shares/share%20one");
    expect(last?.contentType).toBe("application/json");
    expect(JSON.parse(last?.body ?? "{}")).toEqual({ properties: { shareStatus: "Online" } });
  });

  test("retries a 429 response honouring retry-after", async () => {
    const client = createClient({ baseUrl, maxRetries: 2 });
    const res = await client.call<{ refreshed: boolean; attempts: number }>("Shares_Refresh", {
      pathParams: { subscriptionId: "sub", resourceGroupName: "rg", deviceName: "dev", name: "share" },
    });
    expect(res.data.refreshed).toBe(true);
    expect(res.data.attempts).toBeGreaterThanOrEqual(2);
  });

  test("throws OrchidApiError for non-retryable failures", async () => {
    const client = createClient({ baseUrl });
    const carried = client.call("Devices_Get", {
      pathParams: { subscriptionId: "sub", resourceGroupName: "rg", deviceName: "boom" },
    });
    await expect(carried).rejects.toBeInstanceOf(OrchidApiError);
  });

  test("error payload is preserved on the thrown error", async () => {
    const client = createClient({ baseUrl });
    try {
      await client.call("Devices_Get", {
        pathParams: { subscriptionId: "sub", resourceGroupName: "rg", deviceName: "boom" },
      });
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(OrchidApiError);
      const apiErr = err as OrchidApiError;
      expect(apiErr.status).toBe(404);
      expect(apiErr.body).toEqual({ error: { code: "NotFound", message: "device boom missing" } });
    }
  });

  test("rejects when a path parameter is missing", async () => {
    const client = createClient({ baseUrl });
    await expect(client.call("Devices_Get", { pathParams: { subscriptionId: "sub" } })).rejects.toThrow(
      /missing path parameter/,
    );
  });
});

describe("mcp", () => {
  test("MCP_TOOLS covers every endpoint with a schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(ENDPOINTS.length);
    const keys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(keys.size).toBe(ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("tool schemas require every path parameter", () => {
    const tool = findMcpTool("Devices_Get");
    expect(tool).toBeDefined();
    const parsed = tool?.inputSchema.safeParse({
      pathParams: { subscriptionId: "s", resourceGroupName: "r", deviceName: "d" },
    });
    expect(parsed?.success).toBe(true);
    const rejected = tool?.inputSchema.safeParse({ pathParams: { subscriptionId: "s" } });
    expect(rejected?.success).toBe(false);
  });

  test("tool handler executes against the API", async () => {
    const client = createClient({ baseUrl });
    const tool = buildMcpTools(client).find((t) => t.operationId === "Operations_List");
    expect(tool).toBeDefined();
    const result = await tool?.handler({ pathParams: {} });
    expect(result).toEqual({ value: [{ name: "Microsoft.DataBoxEdge/devices/read" }] });
  });
});
