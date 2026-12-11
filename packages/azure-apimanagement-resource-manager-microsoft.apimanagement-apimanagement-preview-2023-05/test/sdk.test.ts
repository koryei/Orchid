import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, expandPath, type ClientOptions } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  path: string;
  method: string;
  search: string;
  authorization: string | null;
  accept: string | null;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

const SUB = "00000000-0000-0000-0000-000000000000";
const COLLECTION_TEMPLATE = "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/deletedservices";
const COLLECTION = `/subscriptions/${SUB}/providers/Microsoft.ApiManagement/deletedservices`;
const SERVICE = `/subscriptions/${SUB}/providers/Microsoft.ApiManagement/locations/eastus/deletedservices/apim-one`;
const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/locations/{location}/deletedservices/{serviceName}";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      recorded.push({
        path: url.pathname,
        method: request.method,
        search: url.search,
        authorization: request.headers.get("authorization"),
        accept: request.headers.get("accept"),
      });

      if (url.pathname === COLLECTION && request.method === "GET") {
        return Response.json({ value: [{ name: "apim-one", location: "eastus" }], nextLink: "next" });
      }
      if (url.pathname === SERVICE && request.method === "GET") {
        if (url.searchParams.get("api-version") !== "2023-05-01-preview") {
          return Response.json({ error: "bad api-version" }, { status: 400 });
        }
        return Response.json({ name: "apim-one", location: "eastus", properties: { state: "deleted" } });
      }
      if (url.pathname === SERVICE && request.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      const throttle = `/subscriptions/${SUB}/providers/Microsoft.ApiManagement/locations/eastus/deletedservices/throttled`;
      if (url.pathname === throttle) {
        return Response.json({ error: "slow down" }, { status: 429, headers: { "Retry-After": "0" } });
      }
      const broken = `/subscriptions/${SUB}/providers/Microsoft.ApiManagement/locations/eastus/deletedservices/broken`;
      if (url.pathname === broken) {
        return Response.json({ error: "boom" }, { status: 503 });
      }
      return Response.json({ error: "not found" }, { status: 404 });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(overrides: ClientOptions = {}): OrchidClient {
  return createClient({ baseUrl, accessToken: "test-token", maxRetries: 1, baseDelayMs: 1, ...overrides });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${COLLECTION_TEMPLATE}`,
      `GET ${SERVICE_TEMPLATE}`,
      `DELETE ${SERVICE_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("lists soft-deleted services and sends api-version plus bearer auth", async () => {
    recorded.length = 0;
    const result = await client().deletedServicesListBySubscription({ subscriptionId: SUB });
    expect(result.value?.[0]?.name).toBe("apim-one");
    expect(result.nextLink).toBe("next");
    const call = recorded[0];
    expect(call?.method).toBe("GET");
    expect(call?.path).toBe(COLLECTION);
    expect(call?.search).toBe("?api-version=2023-05-01-preview");
    expect(call?.authorization).toBe("Bearer test-token");
    expect(call?.accept).toBe("application/json");
  });

  test("gets a soft-deleted service by name with encoded path segments", async () => {
    recorded.length = 0;
    const result = await client().deletedServicesGetByName({
      subscriptionId: SUB,
      location: "eastus",
      serviceName: "apim-one",
    });
    expect(result.name).toBe("apim-one");
    expect(recorded[0]?.path).toBe(SERVICE);
  });

  test("purges a service and tolerates an empty 204 body", async () => {
    recorded.length = 0;
    const result = await client().deletedServicesPurge({
      subscriptionId: SUB,
      location: "eastus",
      serviceName: "apim-one",
    });
    expect(result).toBeUndefined();
    expect(recorded[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After and then surfaces ApiError", async () => {
    recorded.length = 0;
    const error = await client({ maxRetries: 1 })
      .deletedServicesGetByName({ subscriptionId: SUB, location: "eastus", serviceName: "throttled" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ error: "slow down" });
    }
    expect(recorded).toHaveLength(2);
  });

  test("retries 503 up to maxRetries", async () => {
    recorded.length = 0;
    const error = await client({ maxRetries: 2 })
      .deletedServicesGetByName({ subscriptionId: SUB, location: "eastus", serviceName: "broken" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(recorded).toHaveLength(3);
  });

  test("does not retry 4xx client errors", async () => {
    recorded.length = 0;
    const error = await client({ maxRetries: 3 })
      .deletedServicesGetByName({ subscriptionId: SUB, location: "eastus", serviceName: "missing" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
    }
    expect(recorded).toHaveLength(1);
  });

  test("rejects missing path parameters and unsafe base URLs", () => {
    expect(() => expandPath(SERVICE_TEMPLATE, { subscriptionId: SUB })).toThrow("Missing path parameter");
    expect(expandPath(SERVICE_TEMPLATE, { subscriptionId: SUB, location: "eastus", serviceName: "a/b" })).toBe(
      SERVICE.replace("apim-one", "a%2Fb")
    );
    expect(() => createClient({ baseUrl: "ftp://example.test" }).buildUrl("/deletedservices")).toThrow(
      "Unsupported protocol"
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

  test("list handler executes the SDK call", async () => {
    const tools = createMcpTools(client());
    const tool = tools.find((entry) => entry.name === "deleted_services_list_by_subscription");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("apim-one");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const mcp = createMcpServer(client());
    const invalid = await mcp.callTool("deleted_services_get_by_name", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    const failure = await mcp.callTool("deleted_services_purge", {
      subscriptionId: SUB,
      location: "eastus",
      serviceName: "missing",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const mcp = createMcpServer(client());
    const result = await mcp.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(mcp.listTools()).toHaveLength(3);
  });
});
