import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, MCP_TOOLS, OrchidClient, SDK_ENDPOINTS, createMcpServer } from "../src/index";
import { ENDPOINT_TABLE } from "../src/endpoints";

interface Recorded {
  readonly method: string;
  readonly path: string;
  readonly query: string;
  readonly authorization: string | null;
  readonly body: string;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve> | null = null;
let baseUrl = "";

function findEndpoint(operationId: string): (typeof SDK_ENDPOINTS)[number] {
  const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!endpoint) {
    throw new Error(`endpoint ${operationId} missing from SDK_ENDPOINTS`);
  }
  return endpoint;
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = await request.text();
      recorded.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        authorization: request.headers.get("Authorization"),
        body,
      });
      if (url.pathname.endsWith("/vpnSites") && request.method === "GET") {
        return Response.json({ value: [{ name: "vpnSite1" }], nextLink: "https://example.invalid/next" });
      }
      if (url.pathname.includes("/vpnSites/vpnSite1")) {
        if (request.method === "DELETE") {
          return new Response(null, { status: 204 });
        }
        if (request.method === "GET") {
          return Response.json({ name: "vpnSite1", location: "West US" });
        }
        return Response.json({ name: "vpnSite1", location: "West US", tags: { key1: "value1" } }, { status: 200 });
      }
      if (url.pathname.endsWith("/throttled")) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      if (url.pathname.endsWith("/broken")) {
        return new Response("{not json", { status: 200 });
      }
      if (url.pathname.endsWith("/unavailable")) {
        return new Response("unavailable", { status: 503 });
      }
      return Response.json({ ok: true });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server?.stop(true);
});

function makeClient(extra: Partial<ConstructorParameters<typeof OrchidClient>[0]> = {}): OrchidClient {
  return new OrchidClient({ baseUrl, token: "test-token", maxRetries: 1, baseDelayMs: 1, ...extra });
}

describe("SDK endpoint table", () => {
  test("SDK_ENDPOINTS covers the full table with unique operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(ENDPOINT_TABLE.length);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(40);
  });

  test("GET list request resolves path params, query and bearer auth", async () => {
    recorded.length = 0;
    const client = makeClient();
    const endpoint = findEndpoint("VpnSites_List");
    const result = await client.call<{ value: { name: string }[] }>(endpoint.method, endpoint.path, {
      pathParams: { subscriptionId: "subid" },
    });
    expect(result.value[0]?.name).toBe("vpnSite1");
    expect(recorded[0]?.method).toBe("GET");
    expect(recorded[0]?.path).toBe("/subscriptions/subid/providers/Microsoft.Network/vpnSites");
    expect(recorded[0]?.query).toContain("api-version=2018-11-01");
    expect(recorded[0]?.authorization).toBe("Bearer test-token");
  });

  test("GET by name encodes the resource name in the path", async () => {
    recorded.length = 0;
    const client = makeClient();
    const endpoint = findEndpoint("VpnSites_Get");
    const result = await client.call<{ name: string }>(endpoint.method, endpoint.path, {
      pathParams: { subscriptionId: "subid", resourceGroupName: "rg 1", vpnSiteName: "vpnSite1" },
    });
    expect(result.name).toBe("vpnSite1");
    expect(recorded[0]?.path).toBe("/subscriptions/subid/resourceGroups/rg%201/providers/Microsoft.Network/vpnSites/vpnSite1");
  });

  test("PUT sends the JSON body with a content type header", async () => {
    recorded.length = 0;
    const client = makeClient();
    const endpoint = findEndpoint("VpnSites_CreateOrUpdate");
    await client.call(endpoint.method, endpoint.path, {
      pathParams: { subscriptionId: "subid", resourceGroupName: "rg1", vpnSiteName: "vpnSite1" },
      body: { location: "West US" },
    });
    expect(recorded[0]?.method).toBe("PUT");
    expect(JSON.parse(recorded[0]?.body ?? "{}")).toEqual({ location: "West US" });
  });

  test("DELETE tolerates an empty 204 response", async () => {
    const client = makeClient();
    const endpoint = findEndpoint("VpnSites_Delete");
    const result = await client.call(endpoint.method, endpoint.path, {
      pathParams: { subscriptionId: "subid", resourceGroupName: "rg1", vpnSiteName: "vpnSite1" },
    });
    expect(result).toBeUndefined();
  });

  test("missing path parameter is rejected before any request", async () => {
    const client = makeClient();
    const endpoint = findEndpoint("VirtualHubs_Get");
    await expect(client.call(endpoint.method, endpoint.path, { pathParams: { subscriptionId: "subid" } })).rejects.toThrow(
      /Missing path parameter/
    );
  });

  test("429 responses are retried and then surfaced as ApiError", async () => {
    const client = makeClient();
    await expect(client.call("GET", "/throttled")).rejects.toBeInstanceOf(ApiError);
    const throttled = recorded.filter((entry) => entry.path === "/throttled");
    expect(throttled.length).toBe(2);
  });

  test("503 responses exhaust retries and report the status", async () => {
    const client = makeClient({ maxRetries: 0 });
    await expect(client.call("GET", "/unavailable")).rejects.toMatchObject({ status: 503 });
  });

  test("malformed JSON on a 2xx response is reported", async () => {
    const client = makeClient();
    await expect(client.call("GET", "/broken")).rejects.toBeInstanceOf(ApiError);
  });

  test("CRLF header injection is rejected", async () => {
    const client = makeClient({ headers: { "X-Test": "a\r\nb" } });
    await expect(client.call("GET", "/anything")).rejects.toThrow(/CRLF/);
  });

  test("cross-origin base URLs cannot be smuggled into a path", () => {
    const client = makeClient();
    expect(() => client.buildUrl("//evil.example.com/steal")).toThrow(/origin mismatch/);
  });

  test("early abort stops the request", async () => {
    const client = makeClient({ maxRetries: 0 });
    const controller = new AbortController();
    controller.abort();
    await expect(client.call("GET", "/anything", { signal: controller.signal })).rejects.toThrow();
  });
});

describe("MCP tools", () => {
  test("MCP_TOOLS expose one strict schema and handler per endpoint", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    const get = MCP_TOOLS.find((tool) => tool.operationId === "VpnSites_Get");
    expect(get?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      get?.inputSchema.safeParse({ subscriptionId: "s", resourceGroupName: "r", vpnSiteName: "vpnSite1" }).success
    ).toBe(true);
  });

  test("MCP handler executes the SDK call and returns text content", async () => {
    const serverInstance = createMcpServer(makeClient());
    const tool = serverInstance.tools.find((entry) => entry.operationId === "VpnSites_Get");
    expect(tool).toBeDefined();
    const result = await serverInstance.callTool(tool?.name ?? "", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      vpnSiteName: "vpnSite1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("vpnSite1");
  });

  test("MCP handler reports schema violations without calling the API", async () => {
    const serverInstance = createMcpServer(makeClient());
    const tool = serverInstance.tools.find((entry) => entry.operationId === "VpnSites_Get");
    const result = await serverInstance.callTool(tool?.name ?? "", { subscriptionId: "subid" });
    expect(result.isError).toBe(true);
  });

  test("unknown tool names are rejected", async () => {
    const serverInstance = createMcpServer(makeClient());
    const result = await serverInstance.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
  });
});
