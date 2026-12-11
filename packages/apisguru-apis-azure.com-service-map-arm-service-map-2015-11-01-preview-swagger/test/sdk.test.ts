import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  MCP_TOOLS,
  SDK_ENDPOINTS,
  ServiceMapClient,
  ServiceMapError,
  createClient,
  createMcpServer,
} from "../src/index.js";

interface Recorded {
  method: string;
  path: string;
  query: Record<string, string>;
  body: string | null;
  authorization: string | null;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let attempt = 0;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const query: Record<string, string> = {};
      url.searchParams.forEach((value, key) => {
        query[key] = value;
      });
      const body = request.method === "GET" || request.method === "DELETE" ? null : await request.text();
      recorded.push({
        method: request.method,
        path: url.pathname,
        query,
        body,
        authorization: request.headers.get("authorization"),
      });
      if (url.pathname.endsWith("/throttled")) {
        attempt += 1;
        if (attempt < 3) {
          return new Response(JSON.stringify({ error: { code: "TooManyRequests" } }), {
            status: 429,
            headers: { "content-type": "application/json", "retry-after": "0" },
          });
        }
      }
      if (url.pathname.endsWith("/broken")) {
        return new Response(JSON.stringify({ error: { code: "BadRequest", message: "nope" } }), {
          status: 400,
          headers: { "content-type": "application/json" },
        });
      }
      if (request.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      return new Response(JSON.stringify({ echo: { method: request.method, path: url.pathname, query } }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    },
  });
  baseUrl = `http://localhost:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(): ServiceMapClient {
  return createClient({ baseUrl, token: "test-token", retryDelayMs: 1 });
}

describe("SDK_ENDPOINTS", () => {
  test("covers the workspace scoped Service Map operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(25);
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(SDK_ENDPOINTS.length);
    expect(ids).toContain("Machines_ListByWorkspace");
    expect(ids).toContain("Maps_Generate");
    expect(ids).toContain("Summaries_GetMachines");
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/subscriptions/{subscriptionId}")).toBe(true);
      expect(String(endpoint.method)).toBe(String(endpoint.method).toUpperCase());
    }
  });
});

describe("ServiceMapClient", () => {
  test("interpolates path parameters and appends api-version", async () => {
    const sdk = client();
    const result = await sdk.call<{ echo: { path: string; query: Record<string, string> } }>("Machines_Get", {
      params: {
        subscriptionId: "sub-1",
        resourceGroupName: "rg-sm",
        workspaceName: "ws 1",
        machineName: "m-abc",
        timestamp: "2018-01-07T07:01:16Z",
      },
    });
    expect(result.echo.path).toContain("/subscriptions/sub-1/resourceGroups/rg-sm/");
    expect(result.echo.path).toContain("/workspaces/ws%201/features/serviceMap/machines/m-abc");
    expect(result.echo.query["api-version"]).toBe("2015-11-01-preview");
    expect(result.echo.query.timestamp).toBe("2018-01-07T07:01:16Z");
    const last = recorded.at(-1);
    expect(last?.authorization).toBe("Bearer test-token");
  });

  test("rejects requests missing a required path parameter", async () => {
    const sdk = client();
    await expect(sdk.call("Machines_Get", { params: { subscriptionId: "sub-1" } })).rejects.toBeInstanceOf(
      ServiceMapError
    );
  });

  test("retries 429 responses using Retry-After", async () => {
    const sdk = client();
    attempt = 0;
    const response = await sdk.request("GET", "/throttled");
    expect(response.status).toBe(200);
    expect(attempt).toBe(3);
  });

  test("throws ServiceMapError with status and error code on failure", async () => {
    const sdk = client();
    const failure = sdk.requestJson("GET", "/broken");
    await expect(failure).rejects.toBeInstanceOf(ServiceMapError);
    try {
      await sdk.requestJson("GET", "/broken");
    } catch (error) {
      expect((error as ServiceMapError).status).toBe(400);
      expect((error as ServiceMapError).code).toBe("BadRequest");
    }
  });

  test("sends JSON bodies for write operations and handles 204 responses", async () => {
    const sdk = client();
    const created = await sdk.call<{ echo: { method: string } }>("MachineGroups_Create", {
      params: { subscriptionId: "sub-1", resourceGroupName: "rg", workspaceName: "ws" },
      body: { properties: { displayName: "Foo" } },
    });
    expect(created.echo.method).toBe("POST");
    expect(recorded.at(-1)?.body).toBe(JSON.stringify({ properties: { displayName: "Foo" } }));
    const deleted = await sdk.call("MachineGroups_Delete", {
      params: { subscriptionId: "sub-1", resourceGroupName: "rg", workspaceName: "ws", machineGroupName: "g-1" },
    });
    expect(deleted).toBeUndefined();
    expect(recorded.at(-1)?.method).toBe("DELETE");
  });
});

describe("MCP_TOOLS", () => {
  test("every endpoint has a tool with a strict schema and a handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.method.length).toBeGreaterThan(0);
      expect(tool.path.startsWith("/subscriptions/")).toBe(true);
    }
    const names = new Set(MCP_TOOLS.map((tool) => tool.name));
    expect(names.size).toBe(MCP_TOOLS.length);
  });

  test("schemas require path parameters and reject unknown shapes", () => {
    const tool = MCP_TOOLS.find((candidate) => candidate.path.endsWith("/machines/{machineName}"));
    expect(tool).toBeDefined();
    const schema = tool?.inputSchema;
    expect(schema?.safeParse({}).success).toBe(false);
    expect(
      schema?.safeParse({
        subscriptionId: "sub",
        resourceGroupName: "rg",
        workspaceName: "ws",
        machineName: "m-1",
      }).success
    ).toBe(true);
  });

  test("handlers execute against the mock server through the SDK client", async () => {
    const mcp = createMcpServer(client());
    const listed = mcp.listTools();
    expect(listed.length).toBe(SDK_ENDPOINTS.length);
    const tool = mcp.tools.find((candidate) => candidate.path.endsWith("/summaries/machines"));
    expect(tool).toBeDefined();
    const result = (await mcp.callTool(tool?.name ?? "", {
      subscriptionId: "sub-1",
      resourceGroupName: "rg-sm",
      workspaceName: "ws",
      query: { startTime: "2018-01-08T19:41:59Z" },
    })) as { echo: { path: string; query: Record<string, string> } };
    expect(result.echo.path.endsWith("/summaries/machines")).toBe(true);
    expect(result.echo.query.startTime).toBe("2018-01-08T19:41:59Z");
    await expect(mcp.callTool("does-not-exist", {})).rejects.toThrow();
    await expect(mcp.callTool(tool?.name ?? "", {})).rejects.toThrow();
  });
});
