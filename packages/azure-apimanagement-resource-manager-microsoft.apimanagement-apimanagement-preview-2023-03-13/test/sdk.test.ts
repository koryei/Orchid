import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiManagementClient,
  ApiManagementError,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp";

interface Recorded {
  method: string;
  path: string;
  query: string;
  authorization: string | null;
  contentType: string | null;
  body: string;
}

let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
const recorded: Recorded[] = [];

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
        authorization: request.headers.get("authorization"),
        contentType: request.headers.get("content-type"),
        body,
      });
      if (url.pathname.endsWith("/connectivityCheck")) {
        if (body.includes("force-error")) {
          return new Response(JSON.stringify({ error: { code: "BadRequest" } }), {
            status: 400,
            headers: { "content-type": "application/json" },
          });
        }
        if (body.includes("force-accepted")) {
          return new Response("", { status: 202, headers: { location: "/operations/1" } });
        }
        return new Response(
          JSON.stringify({ connectionStatus: "Connected", hops: [{ type: "Source", address: "10.0.0.1" }], avgLatencyInMs: 12 }),
          { status: 200, headers: { "content-type": "application/json" } }
        );
      }
      return new Response(JSON.stringify({ message: "not found" }), { status: 404 });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

const ids = {
  subscriptionId: "sub-123",
  resourceGroupName: "rg-api",
  serviceName: "apim-svc",
};

describe("SDK client", () => {
  test("SDK_ENDPOINTS covers the OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(1);
    expect(SDK_ENDPOINTS[0]?.method).toBe("POST");
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("PerformConnectivityCheckAsync");
    expect(SDK_ENDPOINTS[0]?.path).toContain("/providers/Microsoft.ApiManagement/service/{serviceName}/connectivityCheck");
  });

  test("performConnectivityCheck sends POST with auth header and api-version", async () => {
    recorded.length = 0;
    const client = createClient({ baseUrl, accessToken: "token-abc" });
    const response = await client.performConnectivityCheck({
      ...ids,
      body: { destination: { address: "10.0.0.2", port: 443 }, protocol: "tcp" },
    });
    expect(response.status).toBe(200);
    expect((response.data as { connectionStatus: string }).connectionStatus).toBe("Connected");
    expect(recorded).toHaveLength(1);
    const first = recorded[0]!;
    expect(first.method).toBe("POST");
    expect(first.path).toBe(
      `/subscriptions/sub-123/resourceGroups/rg-api/providers/Microsoft.ApiManagement/service/apim-svc/connectivityCheck`
    );
    expect(first.query).toContain("api-version=2023-03-01-preview");
    expect(first.authorization).toBe("Bearer token-abc");
    expect(first.contentType).toContain("application/json");
    expect(JSON.parse(first.body)).toEqual({ destination: { address: "10.0.0.2", port: 443 }, protocol: "tcp" });
  });

  test("path parameters are URL-encoded and missing ones throw", async () => {
    const client = new ApiManagementClient({ baseUrl });
    const url = client.buildUrl(SDK_ENDPOINTS[0]!.path, {
      pathParams: { subscriptionId: "a b", resourceGroupName: "rg", serviceName: "svc" },
    });
    expect(url.pathname).toContain("subscriptions/a%20b");
    await expect(
      client.request("POST", SDK_ENDPOINTS[0]!.path, { pathParams: { subscriptionId: "x" } })
    ).rejects.toThrow(/missing required path parameter/);
  });

  test("non-2xx responses raise ApiManagementError with status and body", async () => {
    const client = createClient({ baseUrl });
    try {
      await client.performConnectivityCheck({ ...ids, body: { protocol: "force-error" } as never });
      throw new Error("expected failure");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiManagementError);
      const apiError = error as ApiManagementError;
      expect(apiError.status).toBe(400);
      expect((apiError.body as { error: { code: string } }).error.code).toBe("BadRequest");
    }
  });

  test("202 long-running responses return an empty body and location header", async () => {
    const client = createClient({ baseUrl });
    const response = await client.performConnectivityCheck({ ...ids, body: { protocol: "force-accepted" } as never });
    expect(response.status).toBe(202);
    expect(response.data).toBeUndefined();
    expect(response.headers.get("location")).toBe("/operations/1");
  });

  test("an aborted request rejects", async () => {
    const client = createClient({ baseUrl });
    const controller = new AbortController();
    controller.abort();
    await expect(
      client.performConnectivityCheck({ ...ids, body: {} }, { signal: controller.signal })
    ).rejects.toBeDefined();
  });

  test("custom fetch implementation is honoured", async () => {
    let called = 0;
    const client = new ApiManagementClient({
      baseUrl,
      fetch: async (input, init) => {
        called += 1;
        return fetch(input, init);
      },
    });
    const response = await client.performConnectivityCheck({ ...ids, body: { protocol: "https" } });
    expect(response.status).toBe(200);
    expect(called).toBe(1);
  });
});

describe("MCP server", () => {
  test("MCP_TOOLS exposes a schema and handler for the endpoint", () => {
    expect(MCP_TOOLS).toHaveLength(1);
    const tool = MCP_TOOLS[0]!;
    expect(tool.method).toBe("POST");
    expect(tool.path).toBe(SDK_ENDPOINTS[0]!.path);
    expect(typeof tool.inputSchema.safeParse).toBe("function");
    expect(typeof tool.handler).toBe("function");
    expect(findTool(tool.name)).toBe(tool);
  });

  test("input schema rejects malformed input and accepts valid input", () => {
    const tool = MCP_TOOLS[0]!;
    expect(tool.inputSchema.safeParse({ subscriptionId: "s" }).success).toBe(false);
    expect(
      tool.inputSchema.safeParse({ ...ids, body: { protocol: "tcp", destination: { port: 8080 } } }).success
    ).toBe(true);
    expect(tool.inputSchema.safeParse({ ...ids, body: { protocol: "udp" } }).success).toBe(false);
  });

  test("tool handler performs a real HTTP call through the SDK", async () => {
    recorded.length = 0;
    const result = await callTool(
      "perform_connectivity_check",
      { ...ids, body: { destination: { address: "example.com", port: 443 }, protocol: "https" } },
      { baseUrl, accessToken: "mcp-token" }
    );
    expect((result as { status: number }).status).toBe(200);
    expect(recorded).toHaveLength(1);
    expect(recorded[0]!.authorization).toBe("Bearer mcp-token");
  });

  test("unknown tool names are rejected", async () => {
    await expect(callTool("does_not_exist", {})).rejects.toThrow(/unknown MCP tool/);
  });

  test("invalid tool input is rejected before any request", async () => {
    recorded.length = 0;
    await expect(callTool("perform_connectivity_check", { subscriptionId: "s" }, { baseUrl })).rejects.toThrow(
      /invalid input/
    );
    expect(recorded).toHaveLength(0);
  });
});
