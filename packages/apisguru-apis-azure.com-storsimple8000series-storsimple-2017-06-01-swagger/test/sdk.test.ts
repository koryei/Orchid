import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, fillPath } from "../src/client";
import { MCP_TOOLS, createMcpServer, pathParameters, schemaForPath } from "../src/mcp";

const SUBSCRIPTION = "4385cf00-2d3a-425a-832f-f4285b1c9dce";
const GROUP = "ResourceGroupForSDKTest";
const MANAGER = "ManagerForSDKTest1";

interface SeenRequest {
  method: string;
  path: string;
  query: string;
  authorization: string;
}

const seen: SeenRequest[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

function handler(request: Request): Response {
  const url = new URL(request.url);
  seen.push({
    method: request.method,
    path: url.pathname,
    query: url.search,
    authorization: request.headers.get("authorization") ?? "",
  });
  if (url.pathname.endsWith("/retryAfter")) {
    return new Response(JSON.stringify({ error: "throttled" }), {
      status: 429,
      headers: { "content-type": "application/json", "Retry-After": "0" },
    });
  }
  if (url.pathname.endsWith("/broken")) {
    return new Response("{not-json", { status: 200 });
  }
  if (url.pathname.endsWith("/missing")) {
    return new Response(JSON.stringify({ error: "not found" }), { status: 404 });
  }
  return new Response(JSON.stringify({ ok: true, method: request.method, path: url.pathname }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

beforeAll(() => {
  server = Bun.serve({ port: 0, fetch: handler });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function makeClient(): OrchidClient {
  return new OrchidClient({
    baseUrl,
    accessToken: "test-token",
    maxRetries: 1,
    baseDelayMs: 1,
    timeoutMs: 5_000,
  });
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS has no duplicates and covers spec operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(92);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has("GET /providers/Microsoft.StorSimple/operations")).toBe(true);
    expect(
      keys.has(
        `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorSimple/managers/{managerName}/devices/{deviceName}/volumeContainers/{volumeContainerName}/volumes/{volumeName}`
      )
    ).toBe(true);
  });

  test("path templates expose their placeholders", () => {
    expect(pathParameters("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}")).toEqual([
      "subscriptionId",
      "resourceGroupName",
    ]);
    expect(pathParameters("/providers/Microsoft.StorSimple/operations")).toEqual([]);
  });
});

describe("OrchidClient", () => {
  test("GET call sends api-version, bearer token and resolves the path", async () => {
    seen.length = 0;
    const client = makeClient();
    const result = await client.call<{ ok: boolean }>("Managers_List", {
      pathParams: { subscriptionId: SUBSCRIPTION },
    });
    expect(result.ok).toBe(true);
    const last = seen[seen.length - 1];
    expect(last?.method).toBe("GET");
    expect(last?.path).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.StorSimple/managers`);
    expect(last?.query).toContain("api-version=2017-06-01");
    expect(last?.authorization).toBe("Bearer test-token");
  });

  test("PUT call sends a JSON body and resolves nested paths", async () => {
    seen.length = 0;
    const client = makeClient();
    await client.call("Managers_CreateOrUpdate", {
      pathParams: { subscriptionId: SUBSCRIPTION, resourceGroupName: GROUP, managerName: MANAGER },
      query: { "api-version": "2017-06-01" },
      body: { location: "westus" },
    });
    const last = seen[seen.length - 1];
    expect(last?.method).toBe("PUT");
    expect(last?.path).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.StorSimple/managers/${MANAGER}`
    );
  });

  test("retries a 429 response and then surfaces the ApiError", async () => {
    seen.length = 0;
    const failing = new OrchidClient({
      baseUrl,
      maxRetries: 1,
      baseDelayMs: 1,
      timeoutMs: 5_000,
    });
    let error: unknown = null;
    try {
      await failing.request("GET", "/retryAfter");
    } catch (caught) {
      error = caught;
    }
    expect(error instanceof ApiError).toBe(true);
    expect((error as ApiError).status).toBe(429);
    expect(seen.length).toBe(2);
  });

  test("rejects path traversal and CRLF header injection", async () => {
    const client = makeClient();
    expect(() => fillPath("/subscriptions/{subscriptionId}", { subscriptionId: "../secrets" })).toThrow();
    expect(() => fillPath("/subscriptions/{subscriptionId}", {})).toThrow();
    await expect(
      client.request("GET", "/x", { headers: { "X-Test": "a\r\nInjected: 1" } })
    ).rejects.toThrow();
  });

  test("throws ApiError for non-2xx and malformed JSON", async () => {
    const client = makeClient();
    await expect(client.request("GET", "/missing")).rejects.toBeInstanceOf(ApiError);
    await expect(client.request("GET", "/broken")).rejects.toBeInstanceOf(ApiError);
  });
});

describe("MCP tools", () => {
  test("every tool has a strict schema and an executable handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.name.length).toBeGreaterThan(0);
    }
  });

  test("schema is generated from path parameters", () => {
    const schema = schemaForPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}");
    expect(schema.safeParse({ subscriptionId: "s", resourceGroupName: "g" }).success).toBe(true);
    expect(schema.safeParse({ subscriptionId: "s" }).success).toBe(false);
    expect(schema.safeParse({ subscriptionId: "s", resourceGroupName: "g", extra: 1 }).success).toBe(false);
  });

  test("handler executes the call against the mock server", async () => {
    seen.length = 0;
    const mcp = createMcpServer(makeClient());
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "Managers_Get");
    expect(tool).toBeDefined();
    const result = await mcp.callTool(tool?.name ?? "", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      managerName: MANAGER,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain('"ok":true');
    const last = seen[seen.length - 1];
    expect(last?.path).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.StorSimple/managers/${MANAGER}`
    );
  });

  test("handler reports validation and transport errors", async () => {
    const mcp = createMcpServer(makeClient());
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "Managers_Get");
    const invalid = await mcp.callTool(tool?.name ?? "", {});
    expect(invalid.isError).toBe(true);
    const unknown = await mcp.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });
});
