import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  createClient,
  createMcpServer,
  type NetworkStatusContract,
  type NetworkStatusContractByLocation,
} from "../src/index";
import { MCP_TOOLS } from "../src/mcp";

const sampleStatus: NetworkStatusContract = {
  dnsServers: ["10.0.0.4", "10.0.0.5"],
  connectivityStatus: [
    {
      name: "smtp.azure.com",
      status: "success",
      lastUpdated: "2023-05-01T00:00:00Z",
      lastStatusChange: "2023-05-01T00:00:00Z",
      resourceType: "Storage",
      isOptional: false,
    },
  ],
};

const sampleList: NetworkStatusContractByLocation[] = [{ location: "West Europe", networkStatus: sampleStatus }];

interface SeenRequest {
  url: string;
  apiVersion: string | null;
  authorization: string | null;
}

let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
const seen: SeenRequest[] = [];
let throttled = 0;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      seen.push({
        url: request.url,
        apiVersion: url.searchParams.get("api-version"),
        authorization: request.headers.get("authorization"),
      });
      if (url.pathname.includes("/service/rejected/")) {
        return new Response(JSON.stringify({ error: { message: "denied" } }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.pathname.endsWith("/locations/westeurope/networkstatus")) {
        if (throttled > 0) {
          throttled--;
          return new Response("throttled", { status: 429, headers: { "Retry-After": "0" } });
        }
        return Response.json(sampleStatus);
      }
      if (url.pathname.endsWith("/networkstatus")) {
        return Response.json(sampleList);
      }
      return new Response(JSON.stringify({ error: { message: "not found" } }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

describe("ApiManagementClient", () => {
  test("exposes both OpenAPI operations in SDK_ENDPOINTS", () => {
    expect(SDK_ENDPOINTS.length).toBe(2);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "NetworkStatus_ListByService",
      "NetworkStatus_ListByLocation",
    ]);
  });

  test("listByService requests the service network status path with api-version", async () => {
    seen.length = 0;
    const client = createClient({ baseUrl, headers: { Authorization: "Bearer token-1" } });
    const result = await client.listByService({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "apim-1",
    });
    expect(result).toEqual(sampleList);
    expect(seen.length).toBe(1);
    expect(seen[0]?.url).toContain(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/networkstatus"
    );
    expect(seen[0]?.apiVersion).toBe("2023-05-01-preview");
    expect(seen[0]?.authorization).toBe("Bearer token-1");
  });

  test("listByLocation resolves the location segment and returns the contract", async () => {
    seen.length = 0;
    const client = createClient({ baseUrl });
    const result = await client.listByLocation({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "apim-1",
      locationName: "westeurope",
    });
    expect(result.dnsServers).toEqual(["10.0.0.4", "10.0.0.5"]);
    expect(seen[0]?.url).toContain("/locations/westeurope/networkstatus");
  });

  test("retries a throttled response and then succeeds", async () => {
    throttled = 1;
    const client = createClient({ baseUrl, maxRetries: 2, baseDelayMs: 1 });
    const result = await client.listByLocation({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "apim-1",
      locationName: "westeurope",
    });
    expect(result.connectivityStatus[0]?.status).toBe("success");
    expect(throttled).toBe(0);
  });

  test("rejects unsafe path parameters before sending a request", async () => {
    seen.length = 0;
    const client = createClient({ baseUrl });
    await expect(
      client.listByService({ subscriptionId: "../evil", resourceGroupName: "rg-1", serviceName: "apim-1" })
    ).rejects.toThrow(/Unsafe path parameter/);
    expect(seen.length).toBe(0);
  });

  test("surfaces non-retryable HTTP failures as ApiError", async () => {
    const client = createClient({ baseUrl, maxRetries: 0 });
    const failure = client.listByService({ subscriptionId: "s", resourceGroupName: "r", serviceName: "rejected" });
    await expect(failure).rejects.toBeInstanceOf(ApiError);
  });
});

describe("MCP tools", () => {
  test("covers every SDK endpoint with a Zod schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(SDK_ENDPOINTS.some((entry) => entry.operationId === tool.operationId)).toBe(true);
    }
  });

  test("handler executes the SDK call through the MCP server", async () => {
    const mcp = createMcpServer({ baseUrl });
    const result = await mcp.callTool("network_status_list_by_service", {
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "apim-1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("West Europe");
  });

  test("handler rejects invalid input without calling the API", async () => {
    const mcp = createMcpServer({ baseUrl });
    const result = await mcp.callTool("network_status_list_by_location", { subscriptionId: "" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.length).toBeGreaterThan(0);
  });
});
