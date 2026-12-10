import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApplicationSecurityGroupClient,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  createMcpServer,
} from "../src/index.js";

interface RecordedRequest {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | undefined;
}

interface MockResponse {
  status: number;
  body?: unknown;
  headers?: Record<string, string>;
}

function createMockFetch(responses: MockResponse[]): {
  fetchImpl: (input: string, init?: RequestInit) => Promise<Response>;
  requests: RecordedRequest[];
} {
  const requests: RecordedRequest[] = [];
  let index = 0;
  const fetchImpl = async (input: string, init?: RequestInit): Promise<Response> => {
    const headers: Record<string, string> = {};
    for (const [key, value] of Object.entries((init?.headers ?? {}) as Record<string, string>)) {
      headers[key.toLowerCase()] = value;
    }
    requests.push({
      url: input,
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = responses[index] ?? { status: 200 };
    index++;
    const payload = next.body === undefined ? "" : JSON.stringify(next.body);
    return new Response(next.status === 204 ? null : payload, {
      status: next.status,
      headers: { "content-type": "application/json", ...(next.headers ?? {}) },
    });
  };
  return { fetchImpl, requests };
}

const SUBSCRIPTION = "00000000-0000-0000-0000-000000000000";
const GROUP = {
  id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/rg1/providers/Microsoft.Network/applicationSecurityGroups/test-asg`,
  location: "westus",
  name: "test-asg",
  type: "Microsoft.Network/applicationSecurityGroups",
  properties: { provisioningState: "Succeeded", resourceGuid: "guid-1" },
};

function client(responses: MockResponse[]): {
  sdk: ApplicationSecurityGroupClient;
  requests: RecordedRequest[];
} {
  const { fetchImpl, requests } = createMockFetch(responses);
  const sdk = new ApplicationSecurityGroupClient({
    subscriptionId: SUBSCRIPTION,
    accessToken: "test-token",
    fetch: fetchImpl,
  });
  return { sdk, requests };
}

describe("SDK_ENDPOINTS", () => {
  test("declares one descriptor per OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(6);
    const operationIds = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId).sort();
    expect(operationIds).toEqual([
      "ApplicationSecurityGroups_CreateOrUpdate",
      "ApplicationSecurityGroups_Delete",
      "ApplicationSecurityGroups_Get",
      "ApplicationSecurityGroups_List",
      "ApplicationSecurityGroups_ListAll",
      "ApplicationSecurityGroups_UpdateTags",
    ]);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/subscriptions/{subscriptionId}")).toBe(true);
      expect(["GET", "PUT", "PATCH", "DELETE"]).toContain(endpoint.method);
    }
  });
});

describe("ApplicationSecurityGroupClient", () => {
  test("listAll requests the subscription collection with api-version and bearer auth", async () => {
    const { sdk, requests } = client([{ status: 200, body: { value: [GROUP] } }]);
    const result = await sdk.listAll();
    expect(result.value?.[0]?.name).toBe("test-asg");
    expect(requests).toHaveLength(1);
    const request = requests[0];
    expect(request?.method).toBe("GET");
    expect(request?.url).toBe(
      `https://management.azure.com/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/applicationSecurityGroups?api-version=2018-12-01`
    );
    expect(request?.headers["authorization"]).toBe("Bearer test-token");
    expect(request?.headers["accept"]).toBe("application/json");
  });

  test("list scopes to the resource group and encodes path segments", async () => {
    const { sdk, requests } = client([{ status: 200, body: { value: [] } }]);
    await sdk.list("rg 1/odd");
    expect(requests[0]?.url).toBe(
      `https://management.azure.com/subscriptions/${SUBSCRIPTION}/resourceGroups/rg%201%2Fodd/providers/Microsoft.Network/applicationSecurityGroups?api-version=2018-12-01`
    );
  });

  test("get returns the resource for the item path", async () => {
    const { sdk, requests } = client([{ status: 200, body: GROUP }]);
    const result = await sdk.get("rg1", "test-asg");
    expect(result.properties?.provisioningState).toBe("Succeeded");
    expect(requests[0]?.method).toBe("GET");
    expect(requests[0]?.url).toContain("/resourceGroups/rg1/providers/Microsoft.Network/applicationSecurityGroups/test-asg");
  });

  test("createOrUpdate sends a JSON PUT body", async () => {
    const { sdk, requests } = client([{ status: 201, body: GROUP }]);
    const result = await sdk.createOrUpdate("rg1", "test-asg", { location: "westus" });
    expect(result.name).toBe("test-asg");
    expect(requests[0]?.method).toBe("PUT");
    expect(requests[0]?.headers["content-type"]).toBe("application/json");
    expect(JSON.parse(requests[0]?.body ?? "{}")).toEqual({ location: "westus" });
  });

  test("updateTags patches tags onto the resource", async () => {
    const { sdk, requests } = client([
      { status: 200, body: { ...GROUP, tags: { tag1: "value1" } } },
    ]);
    const result = await sdk.updateTags("rg1", "test-asg", { tags: { tag1: "value1" } });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(requests[0]?.method).toBe("PATCH");
    expect(JSON.parse(requests[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("delete resolves for a 204 response and tolerates an empty body", async () => {
    const { sdk, requests } = client([{ status: 204 }]);
    await expect(sdk.delete("rg1", "test-asg")).resolves.toBeUndefined();
    expect(requests[0]?.method).toBe("DELETE");
  });

  test("surfaces non-2xx responses as ApiError with status and request id", async () => {
    const { sdk } = client([
      { status: 404, body: { error: { code: "NotFound" } }, headers: { "x-ms-request-id": "req-1" } },
    ]);
    const error = await sdk.get("rg1", "missing").then(
      () => undefined,
      (err: unknown) => err
    );
    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(404);
    expect(apiError.requestId).toBe("req-1");
    expect(apiError.message).toContain("404");
  });

  test("propagates abort signals to fetch", async () => {
    const controller = new AbortController();
    controller.abort();
    const { sdk } = client([{ status: 200, body: GROUP }]);
    let seen: AbortSignal | undefined;
    const wrapped = new ApplicationSecurityGroupClient({
      subscriptionId: SUBSCRIPTION,
      signal: controller.signal,
      fetch: async (input: string, init?: RequestInit): Promise<Response> => {
        seen = init?.signal ?? undefined;
        return new Response(JSON.stringify(GROUP), { status: 200 });
      },
    });
    await wrapped.get("rg1", "test-asg");
    expect(seen).toBe(controller.signal);
    await sdk.listAll();
  });

  test("rejects a missing subscriptionId", () => {
    expect(
      () => new ApplicationSecurityGroupClient({ subscriptionId: "" })
    ).toThrow("subscriptionId is required");
  });
});

describe("MCP_TOOLS", () => {
  test("every tool exposes a strict Zod schema and an executable handler", () => {
    expect(MCP_TOOLS).toHaveLength(6);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.path.startsWith("/subscriptions/{subscriptionId}")).toBe(true);
    }
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys).toEqual(new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)));
  });

  test("strict schemas reject unknown keys and invalid names", () => {
    const getTool = MCP_TOOLS.find((tool) => tool.operationId === "ApplicationSecurityGroups_Get");
    expect(getTool).toBeDefined();
    expect(
      getTool?.inputSchema.safeParse({ resourceGroupName: "rg1", applicationSecurityGroupName: "asg1" }).success
    ).toBe(true);
    expect(getTool?.inputSchema.safeParse({ resourceGroupName: "", applicationSecurityGroupName: "asg1" }).success).toBe(
      false
    );
    expect(
      getTool?.inputSchema.safeParse({ resourceGroupName: "rg1", applicationSecurityGroupName: "asg1", extra: 1 })
        .success
    ).toBe(false);
  });

  test("callTool dispatches get through the SDK", async () => {
    const { fetchImpl, requests } = createMockFetch([{ status: 200, body: GROUP }]);
    const server = createMcpServer({ subscriptionId: SUBSCRIPTION, fetch: fetchImpl });
    const result = await server.callTool("applicationSecurityGroups_get", {
      resourceGroupName: "rg1",
      applicationSecurityGroupName: "test-asg",
    });
    expect((result as { name?: string }).name).toBe("test-asg");
    expect(requests[0]?.method).toBe("GET");
  });

  test("callTool dispatches delete and returns a deletion receipt", async () => {
    const { fetchImpl, requests } = createMockFetch([{ status: 200 }]);
    const server = createMcpServer({ subscriptionId: SUBSCRIPTION, fetch: fetchImpl });
    const result = await server.callTool("applicationSecurityGroups_delete", {
      resourceGroupName: "rg1",
      applicationSecurityGroupName: "test-asg",
    });
    expect(result).toEqual({ deleted: true });
    expect(requests[0]?.method).toBe("DELETE");
  });

  test("callTool validates input and rejects unknown tools", async () => {
    const { fetchImpl } = createMockFetch([]);
    const server = createMcpServer({ subscriptionId: SUBSCRIPTION, fetch: fetchImpl });
    await expect(server.callTool("applicationSecurityGroups_list", {})).rejects.toThrow();
    await expect(server.callTool("does_not_exist", {})).rejects.toThrow("Unknown MCP tool");
  });
});
