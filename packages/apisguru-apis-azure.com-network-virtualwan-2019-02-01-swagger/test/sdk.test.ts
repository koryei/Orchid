import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  OrchidApiError,
  SDK_ENDPOINTS,
  VirtualWanClient,
  createMcpTools,
  MCP_TOOLS,
  pathParamsOf,
} from "../src/index";

interface RecordedRequest {
  method: string;
  pathname: string;
  search: string;
  authorization: string | null;
  contentType: string | null;
  body: string;
}

let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
const recorded: RecordedRequest[] = [];
let attempts = 0;
let slowHits = 0;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = await request.text();
      recorded.push({
        method: request.method,
        pathname: url.pathname,
        search: url.search,
        authorization: request.headers.get("authorization"),
        contentType: request.headers.get("content-type"),
        body,
      });

      if (url.pathname.endsWith("/flaky")) {
        attempts += 1;
        if (attempts < 3) return new Response("busy", { status: 503 });
        return Response.json({ ok: true, attempts });
      }
      if (url.pathname.endsWith("/throttled")) {
        attempts += 1;
        if (attempts < 2) {
          return new Response("slow down", { status: 429, headers: { "retry-after": "0" } });
        }
        return Response.json({ ok: true });
      }
      if (url.pathname.endsWith("/slow")) {
        slowHits += 1;
        await new Promise((resolve) => setTimeout(resolve, 200));
        return Response.json({ hits: slowHits });
      }
      if (url.pathname.includes("/subscriptions/missing")) {
        return new Response(JSON.stringify({ error: { code: "NotFound" } }), { status: 404 });
      }
      if (request.method === "DELETE") return new Response(null, { status: 204 });
      return Response.json({ method: request.method, pathname: url.pathname, received: body || null });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

describe("VirtualWanClient", () => {
  test("resolves path templates and always sets api-version", () => {
    const client = new VirtualWanClient({ baseUrl });
    const url = client.resolveUrl(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites/{vpnSiteName}",
      { pathParams: { subscriptionId: "sub id", resourceGroupName: "rg1", vpnSiteName: "site1" }, query: { top: 5 } },
    );
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg1/providers/Microsoft.Network/vpnSites/site1",
    );
    expect(url.searchParams.get("api-version")).toBe("2019-02-01");
    expect(url.searchParams.get("top")).toBe("5");
  });

  test("rejects unresolved path parameters", () => {
    const client = new VirtualWanClient({ baseUrl });
    expect(() => client.resolveUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnSites")).toThrow(
      /unresolved path parameter/,
    );
  });

  test("sends bearer auth and decodes the JSON response", async () => {
    const client = new VirtualWanClient({ baseUrl, token: "secret-token" });
    const result = await client.invokeJson<{ method: string; pathname: string }>("VpnSites_List", {
      pathParams: { subscriptionId: "sub1" },
    });
    expect(result.method).toBe("GET");
    expect(result.pathname).toBe("/subscriptions/sub1/providers/Microsoft.Network/vpnSites");
    const last = recorded[recorded.length - 1];
    expect(last?.authorization).toBe("Bearer secret-token");
  });

  test("serializes JSON bodies for write operations", async () => {
    const client = new VirtualWanClient({ baseUrl });
    await client.invoke("VpnSites_CreateOrUpdate", {
      pathParams: { subscriptionId: "sub1", resourceGroupName: "rg1", vpnSiteName: "site1" },
      body: { location: "West US" },
    });
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("PUT");
    expect(last?.contentType).toBe("application/json");
    expect(last?.body).toBe(JSON.stringify({ location: "West US" }));
  });

  test("retries 503 responses with exponential backoff", async () => {
    attempts = 0;
    const client = new VirtualWanClient({ baseUrl, maxRetries: 3, retryDelayMs: 1 });
    const response = await client.request("GET", "/flaky");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, attempts: 3 });
  });

  test("retries 429 responses honoring retry-after", async () => {
    attempts = 0;
    const client = new VirtualWanClient({ baseUrl, maxRetries: 2, retryDelayMs: 1 });
    const result = await client.json<{ ok: boolean }>("GET", "/throttled");
    expect(result.ok).toBe(true);
    expect(attempts).toBe(2);
  });

  test("throws OrchidApiError with status and body on failure", async () => {
    const client = new VirtualWanClient({ baseUrl });
    const error = await client
      .json("GET", "/subscriptions/missing/providers/Microsoft.Network/vpnSites")
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(OrchidApiError);
    const apiError = error as OrchidApiError;
    expect(apiError.status).toBe(404);
    expect(apiError.body).toContain("NotFound");
  });

  test("aborts requests that exceed the timeout", async () => {
    const client = new VirtualWanClient({ baseUrl });
    await expect(client.json("GET", "/slow", { timeoutMs: 10 })).rejects.toThrow();
  });
});

describe("MCP server", () => {
  test("exposes one tool per SDK endpoint with a Zod schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.length).toBe(43);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
  });

  test("generates required path-parameter fields from the path template", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "VpnConnections_Get");
    expect(tool).toBeDefined();
    const names = pathParamsOf(tool?.path ?? "");
    expect(names).toEqual(["subscriptionId", "resourceGroupName", "gatewayName", "connectionName"]);
    const parsed = tool?.inputSchema.safeParse({
      subscriptionId: "sub1",
      resourceGroupName: "rg1",
      gatewayName: "gw1",
      connectionName: "conn1",
    });
    expect(parsed?.success).toBe(true);
    const rejected = tool?.inputSchema.safeParse({ subscriptionId: "sub1" });
    expect(rejected?.success).toBe(false);
  });

  test("handlers call the SDK client and return text content", async () => {
    const client = new VirtualWanClient({ baseUrl });
    const tools = createMcpTools({ client });
    const tool = tools.find((entry) => entry.operationId === "VirtualHubs_ListByResourceGroup");
    expect(tool).toBeDefined();
    const result = await tool?.handler({ subscriptionId: "sub9", resourceGroupName: "rg9" });
    expect(result?.isError).toBeUndefined();
    const text = result?.content[0]?.text ?? "";
    expect(text).toContain("/subscriptions/sub9/resourceGroups/rg9/providers/Microsoft.Network/virtualHubs");
  });

  test("handlers reject invalid input without performing a request", async () => {
    const before = recorded.length;
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "VpnSites_Get");
    const result = await tool?.handler({ subscriptionId: "sub1" });
    expect(result?.isError).toBe(true);
    expect(recorded.length).toBe(before);
  });

  test("handlers surface API failures as error results", async () => {
    const client = new VirtualWanClient({ baseUrl });
    const tools = createMcpTools({ client });
    const tool = tools.find((entry) => entry.operationId === "VpnSites_List");
    const result = await tool?.handler({ subscriptionId: "missing" });
    expect(result?.isError).toBe(true);
    expect(result?.content[0]?.text).toContain("404");
  });
});
