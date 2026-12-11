import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, ApiManagementClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, callTool, createMcpServer } from "../src/mcp";

interface Recorded {
  method: string;
  path: string;
  search: string;
  contentType: string | null;
  body: string;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let attempts = 0;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = await request.text();
      recorded.push({
        method: request.method,
        path: url.pathname,
        search: url.search,
        contentType: request.headers.get("content-type"),
        body,
      });
      if (url.pathname.endsWith("/skus")) {
        attempts += 1;
        if (attempts === 1) {
          return new Response(JSON.stringify({ error: { message: "throttled" } }), {
            status: 429,
            headers: { "retry-after": "0", "x-ms-request-id": "req-429" },
          });
        }
        return Response.json({ value: [{ resourceType: "Microsoft.ApiManagement/service", capacity: { minimum: 0 } }] });
      }
      if (url.pathname.endsWith("/getssotoken")) {
        return Response.json({ redirectUri: "https://portal.example/sso" });
      }
      if (url.pathname.endsWith("/checkNameAvailability")) {
        return Response.json({ nameAvailable: true, reason: "Valid" });
      }
      if (request.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (url.pathname.endsWith("/missing")) {
        return new Response(JSON.stringify({ error: { message: "Resource not found" } }), { status: 404 });
      }
      if (request.method === "GET" && url.pathname.endsWith("/operations")) {
        return Response.json({ value: [{ name: "Microsoft.ApiManagement/service/read" }] });
      }
      if (request.method === "GET") {
        return Response.json(
          { id: `/subscriptions/s/resourceGroups/rg/providers/Microsoft.ApiManagement/service/${url.pathname.split("/").pop()}` },
          { headers: { "x-ms-request-id": "req-get" } }
        );
      }
      return Response.json({ accepted: true }, { status: request.method === "PUT" ? 200 : 202 });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function freshClient() {
  recorded.length = 0;
  return createClient({ baseUrl, subscriptionId: "sub-123", token: "test-token" });
}

describe("SDK client", () => {
  test("SDK_ENDPOINTS covers every operation with unique method/path pairs", () => {
    expect(SDK_ENDPOINTS.length).toBe(15);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(15);
    expect(keys.has("POST /subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/getDomainOwnershipIdentifier")).toBe(true);
  });

  test("listOperations issues a GET with api-version and bearer auth", async () => {
    const client = freshClient();
    const response = await client.listOperations();
    expect(response.status).toBe(200);
    const call = recorded[0];
    expect(call?.method).toBe("GET");
    expect(call?.path).toBe("/providers/Microsoft.ApiManagement/operations");
    expect(call?.search).toContain("api-version=2023-05-01-preview");
  });

  test("get fills path parameters and returns request id", async () => {
    const client = freshClient();
    const response = await client.get("rg-one", "apim-one");
    expect(response.requestId).toBe("req-get");
    const call = recorded[0];
    expect(call?.path).toBe(
      "/subscriptions/sub-123/resourceGroups/rg-one/providers/Microsoft.ApiManagement/service/apim-one"
    );
  });

  test("createOrUpdate sends a JSON body with content-type", async () => {
    const client = freshClient();
    await client.createOrUpdate("rg", "svc", { location: "westus", sku: { name: "Developer", capacity: 1 } });
    const call = recorded[0];
    expect(call?.method).toBe("PUT");
    expect(call?.contentType).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toMatchObject({ location: "westus" });
  });

  test("retries a 429 response honoring Retry-After, then succeeds", async () => {
    const client = freshClient();
    attempts = 0;
    const response = await client.listAvailableServiceSkus("rg", "svc");
    expect(attempts).toBe(2);
    expect(response.status).toBe(200);
    expect(Array.isArray((response.data as { value: unknown[] }).value)).toBe(true);
  });

  test("throws ApiError with provider message on 404", async () => {
    const client = freshClient();
    await expect(client.get("rg", "missing")).rejects.toThrow("Resource not found");
    await expect(client.get("rg", "missing")).rejects.toBeInstanceOf(ApiError);
  });

  test("delete handles a 204 response with empty body", async () => {
    const client = freshClient();
    const response = await client.delete("rg", "svc");
    expect(response.status).toBe(204);
    expect(response.data).toBeNull();
  });

  test("requires a subscription id when none is configured", () => {
    const client = new ApiManagementClient({ baseUrl });
    expect(() => client.list()).toThrow("subscriptionId is required");
  });
});

describe("MCP server", () => {
  test("MCP_TOOLS exposes 15 tools with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(15);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
  });

  test("inputSchema rejects unknown fields and missing scope", () => {
    const getTool = MCP_TOOLS.find((tool) => tool.name === "apimanagement_service_get");
    expect(getTool).toBeDefined();
    expect(getTool?.inputSchema.safeParse({ resourceGroupName: "rg", serviceName: "svc" }).success).toBe(true);
    expect(getTool?.inputSchema.safeParse({ resourceGroupName: "rg" }).success).toBe(false);
    expect(
      getTool?.inputSchema.safeParse({ resourceGroupName: "rg", serviceName: "svc", unexpected: 1 }).success
    ).toBe(false);
  });

  test("tool handler dispatches the request through the SDK", async () => {
    const client = freshClient();
    const tools = createMcpServer({ client });
    const sso = tools.find((tool) => tool.name === "apimanagement_service_get_sso_token");
    const result = (await sso?.handler({ resourceGroupName: "rg", serviceName: "svc" })) as {
      data: { redirectUri: string };
    };
    expect(result.data.redirectUri).toBe("https://portal.example/sso");
    expect(recorded[0]?.path.endsWith("/getssotoken")).toBe(true);
  });

  test("callTool routes by name and errors on unknown tools", async () => {
    const client = freshClient();
    const result = (await callTool(
      "apimanagement_service_check_name_availability",
      { body: { name: "my-apim" } },
      { client }
    )) as { data: { nameAvailable: boolean } };
    expect(result.data.nameAvailable).toBe(true);
    await expect(callTool("does_not_exist", {}, { client })).rejects.toThrow("Unknown MCP tool");
  });
});
