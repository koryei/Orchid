import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import type { Server } from "bun";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  authorization: string | null;
}

interface RouteState {
  calls: Recorded[];
  mode: "ok" | "throttle-once" | "server-error" | "unauthorized" | "malformed";
}

const state: RouteState = {
  calls: [],
  mode: "ok",
};

const SERVICE_STATUS = [
  {
    location: "East US",
    networkStatus: {
      dnsServers: ["10.0.0.4", "10.0.0.5"],
      connectivityStatus: [
        {
          name: "storage.azure.com",
          status: "success",
          lastUpdated: "2024-01-01T00:00:00Z",
          lastStatusChange: "2024-01-01T00:00:00Z",
          resourceType: "Storage",
          isOptional: false,
        },
      ],
    },
  },
];

const LOCATION_STATUS = {
  dnsServers: ["10.0.0.4"],
  connectivityStatus: [
    {
      name: "keyvault.azure.com",
      status: "failure",
      error: "connection refused",
      lastUpdated: "2024-01-01T00:00:00Z",
      lastStatusChange: "2024-01-01T00:00:00Z",
      resourceType: "KeyVault",
      isOptional: true,
    },
  ],
};

let server: Server<undefined>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      state.calls.push({
        url,
        method: request.method,
        headers: request.headers,
        authorization: request.headers.get("authorization"),
      });
      const callNumber = state.calls.length;
      if (state.mode === "throttle-once" && callNumber === 1) {
        return new Response(JSON.stringify({ error: { code: "TooManyRequests" } }), {
          status: 429,
          headers: { "Content-Type": "application/json", "Retry-After": "0" },
        });
      }
      if (state.mode === "server-error") {
        return new Response(JSON.stringify({ error: { code: "ServiceUnavailable" } }), {
          status: 503,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (state.mode === "unauthorized") {
        return new Response(JSON.stringify({ error: { code: "Unauthorized" } }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (state.mode === "malformed") {
        return new Response("{not-json", { status: 200 });
      }
      if (url.pathname.endsWith("/locations/westus/networkstatus")) {
        return new Response(JSON.stringify(LOCATION_STATUS), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify(SERVICE_STATUS), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function reset(mode: RouteState["mode"] = "ok"): void {
  state.calls = [];
  state.mode = mode;
}

const scope = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a stable operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/networkstatus`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/locations/{locationName}/networkstatus`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listNetworkStatusByService encodes the scope and sends the api-version", async () => {
    reset();
    const client = new OrchidClient({ baseUrl, token: "token-1" });
    const result = await client.listNetworkStatusByService(scope);
    expect(result).toEqual(SERVICE_STATUS as never);
    expect(state.calls).toHaveLength(1);
    const call = state.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/networkstatus"
    );
    expect(call?.url.searchParams.get("api-version")).toBe("2023-09-01-preview");
    expect(call?.authorization).toBe("Bearer token-1");
    expect(call?.headers.get("accept")).toBe("application/json");
  });

  test("listNetworkStatusByLocation targets the location scope and honours an apiVersion override", async () => {
    reset();
    const client = createClient({ baseUrl, apiVersion: "2024-05-01" });
    const result = await client.listNetworkStatusByLocation({ ...scope, locationName: "westus" });
    expect(result.dnsServers).toEqual(["10.0.0.4"]);
    expect(result.connectivityStatus[0]?.status).toBe("failure");
    const call = state.calls[0];
    expect(call?.url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/locations/westus/networkstatus"
    );
    expect(call?.url.searchParams.get("api-version")).toBe("2024-05-01");
    expect(call?.authorization).toBeNull();
  });

  test("retries a 429 response honouring Retry-After before succeeding", async () => {
    reset("throttle-once");
    const client = new OrchidClient({ baseUrl, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listNetworkStatusByService(scope);
    expect(Array.isArray(result)).toBe(true);
    expect(state.calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    reset("server-error");
    const client = new OrchidClient({ baseUrl, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listNetworkStatusByService(scope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(state.calls).toHaveLength(2);
  });

  test("does not retry 4xx responses and rejects malformed JSON", async () => {
    reset("unauthorized");
    const client = new OrchidClient({ baseUrl, maxRetries: 3 });
    await expect(client.listNetworkStatusByLocation({ ...scope, locationName: "westus" })).rejects.toThrow(
      "HTTP 401"
    );
    expect(state.calls).toHaveLength(1);

    reset("malformed");
    await expect(client.listNetworkStatusByService(scope)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols and missing path parameters", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/x")).toThrow("Unsupported protocol");
    const local = new OrchidClient({ baseUrl });
    await expect(local.listNetworkStatusByService({ ...scope, serviceName: "" })).rejects.toThrow(
      "Missing required path parameter: serviceName"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("network_status_list_by_service handler executes the SDK call", async () => {
    reset();
    const tools = createMcpTools(new OrchidClient({ baseUrl }));
    const tool = tools.find((entry) => entry.name === "network_status_list_by_service");
    if (!tool) {
      throw new Error("network_status_list_by_service tool missing");
    }
    const result = await tool.handler(scope);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SERVICE_STATUS));
    expect(state.calls[0]?.url.pathname.endsWith("/networkstatus")).toBe(true);
  });

  test("network_status_list_by_location validates input and reports HTTP failures", async () => {
    reset("unauthorized");
    const server2 = createMcpServer(new OrchidClient({ baseUrl, maxRetries: 0 }));
    const invalid = await server2.callTool("network_status_list_by_location", { subscriptionId: "sub-1" });
    expect(invalid.isError).toBe(true);

    const failure = await server2.callTool("network_status_list_by_location", {
      ...scope,
      locationName: "westus",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(server2.listTools()).toHaveLength(2);
  });

  test("unknown tool names return an error result", async () => {
    const server2 = createMcpServer(new OrchidClient({ baseUrl }));
    const result = await server2.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
  });
});
