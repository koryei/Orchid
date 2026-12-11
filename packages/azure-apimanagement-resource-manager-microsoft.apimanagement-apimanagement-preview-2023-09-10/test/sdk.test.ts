import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementClient,
  createClient,
  SDK_ENDPOINTS,
} from "../src/client";
import { callTool, findTool, MCP_TOOLS } from "../src/mcp";

const ALL_POLICIES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/allPolicies";

interface Recorded {
  method: string;
  pathname: string;
  apiVersion: string | null;
  authorization: string | null;
  attempt: number;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let retryAttempts = 0;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      recorded.push({
        method: request.method,
        pathname: url.pathname,
        apiVersion: url.searchParams.get("api-version"),
        authorization: request.headers.get("authorization"),
        attempt: recorded.length,
      });

      if (url.pathname.endsWith("/allPolicies")) {
        return Response.json({
          count: 1,
          value: [{ policyName: "global", policyType: "Global", policyContent: "<policies/>" }],
        });
      }
      if (url.pathname.endsWith("/retryPolicies")) {
        retryAttempts += 1;
        if (retryAttempts === 1) {
          return new Response("throttled", { status: 429, headers: { "retry-after": "0" } });
        }
        return Response.json({ value: [], count: 0 });
      }
      if (url.pathname.endsWith("/missingService")) {
        return Response.json(
          { error: { code: "ResourceNotFound", message: "service not found" } },
          { status: 404 },
        );
      }
      return new Response("unexpected", { status: 500 });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

describe("SDK endpoint manifest", () => {
  test("declares the AllPolicies list operation with its OpenAPI path", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const [endpoint] = SDK_ENDPOINTS;
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.path).toBe(ALL_POLICIES_PATH);
    expect(endpoint?.operationId).toBe("AllPolicies_ListByService");
  });
});

describe("ApiManagementClient", () => {
  test("lists all policies with api-version and bearer auth", async () => {
    recorded.length = 0;
    const client = createClient({ baseUrl, accessToken: "test-token" });
    const result = await client.allPoliciesListByService({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "svc-1",
    });

    expect(result.count).toBe(1);
    expect(result.value?.[0]?.policyName).toBe("global");
    const call = recorded[0];
    expect(call?.method).toBe("GET");
    expect(call?.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1/allPolicies",
    );
    expect(call?.apiVersion).toBe("2023-09-10-preview");
    expect(call?.authorization).toBe("Bearer test-token");
  });

  test("honors apiVersion override and custom query parameters", async () => {
    recorded.length = 0;
    const client = new ApiManagementClient({ baseUrl, apiVersion: "2024-01-01" });
    await client.allPoliciesListByService(
      { subscriptionId: "s", resourceGroupName: "r", serviceName: "n" },
      { query: { $top: 10 } },
    );
    expect(recorded[0]?.apiVersion).toBe("2024-01-01");
  });

  test("retries a 429 response honoring Retry-After", async () => {
    retryAttempts = 0;
    const client = createClient({ baseUrl, retryDelayMs: 0 });
    const result = await client.request<{ count?: number }>(
      "GET",
      "/subscriptions/{subscriptionId}/retryPolicies",
      { subscriptionId: "sub" },
    );
    expect(result.count).toBe(0);
    expect(retryAttempts).toBe(2);
  });

  test("throws a typed ApiError for non-retryable failures", async () => {
    const client = createClient({ baseUrl });
    let caught: unknown;
    try {
      await client.request("GET", "/subscriptions/{subscriptionId}/missingService", {
        subscriptionId: "sub",
      });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    const apiError = caught as ApiError;
    expect(apiError.status).toBe(404);
    expect(apiError.code).toBe("ResourceNotFound");
    expect(apiError.message).toBe("service not found");
  });
});

describe("MCP tools", () => {
  test("every tool mirrors an SDK endpoint and has a schema plus handler", () => {
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      const match = SDK_ENDPOINTS.find(
        (endpoint) => endpoint.method === tool.method && endpoint.path === tool.path,
      );
      expect(match).toBeDefined();
    }
  });

  test("tool input schema rejects incomplete input", () => {
    const tool = findTool("allPolicies_listByService");
    expect(tool).toBeDefined();
    const result = tool?.inputSchema.safeParse({ subscriptionId: "sub" });
    expect(result?.success).toBe(false);
    const ok = tool?.inputSchema.safeParse({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      serviceName: "svc",
    });
    expect(ok?.success).toBe(true);
  });

  test("tool handler executes against the mock ARM endpoint", async () => {
    recorded.length = 0;
    const tool = findTool("allPolicies_listByService");
    const client = createClient({ baseUrl, accessToken: "mcp-token" });
    const output = (await tool?.handler(
      { subscriptionId: "sub-2", resourceGroupName: "rg-2", serviceName: "svc-2" },
      client,
    )) as { count?: number };
    expect(output.count).toBe(1);
    expect(recorded[0]?.authorization).toBe("Bearer mcp-token");
  });

  test("callTool dispatches by name and rejects unknown tools", async () => {
    const output = (await callTool(
      "allPolicies_listByService",
      { subscriptionId: "s", resourceGroupName: "r", serviceName: "n" },
      { baseUrl },
    )) as { count?: number };
    expect(output.count).toBe(1);
    await expect(callTool("does_not_exist", {}, { baseUrl })).rejects.toThrow("Unknown MCP tool");
  });
});
