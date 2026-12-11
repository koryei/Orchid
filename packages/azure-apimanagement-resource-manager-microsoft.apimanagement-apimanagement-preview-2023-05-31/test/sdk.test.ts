import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS } from "../src/client";
import { ENDPOINT_ROWS } from "../src/endpoints/index";
import { MCP_SERVER, MCP_TOOLS } from "../src/mcp";

interface Recorded {
  method: string;
  path: string;
  query: string;
  body: string;
  ifMatch: string | null;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

const WORKSPACE =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/workspaces";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "HEAD" ? "" : await request.text();
      recorded.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        body,
        ifMatch: request.headers.get("If-Match"),
      });
      if (url.pathname.endsWith("/retry-me")) {
        return new Response("busy", { status: 503 });
      }
      if (url.pathname.endsWith("/author")) {
        return new Response(JSON.stringify({ authorization: request.headers.get("Authorization") }), {
          headers: { "content-type": "application/json" },
        });
      }
      if (request.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      return new Response(JSON.stringify({ value: [{ name: url.pathname }] }), {
        status: 200,
        headers: { "content-type": "application/json", ETag: "W/\"tag-1\"" },
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(extra: Record<string, unknown> = {}): OrchidClient {
  return new OrchidClient({ baseUrl, maxRetries: 1, baseDelayMs: 1, ...extra });
}

const SERVICE = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };

describe("SDK", () => {
  test("exposes every table row as an SDK endpoint", () => {
    expect(SDK_ENDPOINTS.length).toBe(ENDPOINT_ROWS.length);
    expect(ENDPOINT_ROWS.length).toBeGreaterThan(100);
    for (const row of ENDPOINT_ROWS) {
      const match = SDK_ENDPOINTS.find(
        (endpoint) =>
          endpoint.method === row.method &&
          endpoint.path === row.path &&
          endpoint.operationId === row.operationId
      );
      expect(match).toBeDefined();
    }
  });

  test("lists workspaces and sends the api-version query parameter", async () => {
    recorded.length = 0;
    const result = await client().listWorkspaces(SERVICE);
    expect(result.status).toBe(200);
    expect(result.etag).toBe('W/"tag-1"');
    expect(recorded[0]?.method).toBe("GET");
    expect(recorded[0]?.path).toBe(`${WORKSPACE}`);
    expect(recorded[0]?.query).toContain("api-version=2023-05-01-preview");
  });

  test("gets a workspace by id and encodes the path parameter", async () => {
    recorded.length = 0;
    await client().getWorkspace({ ...SERVICE, workspaceId: "ws one" });
    expect(recorded[0]?.path).toBe(`${WORKSPACE}/ws%20one`);
  });

  test("sends a JSON body on create or update", async () => {
    recorded.length = 0;
    const result = await client().call("Workspace_CreateOrUpdate", {
      pathParams: { ...SERVICE, workspaceId: "ws-1" },
      body: { properties: { displayName: "main" } },
      headers: { "If-Match": "*" },
    });
    expect(result.status).toBe(200);
    expect(recorded[0]?.method).toBe("PUT");
    expect(recorded[0]?.body).toBe(JSON.stringify({ properties: { displayName: "main" } }));
    expect(recorded[0]?.ifMatch).toBe("*");
  });

  test("returns an empty result for a 204 delete", async () => {
    const result = await client().call("Workspace_Delete", {
      pathParams: { ...SERVICE, workspaceId: "ws-1" },
    });
    expect(result.status).toBe(204);
    expect(result.data).toBeUndefined();
  });

  test("retries a 503 response and surfaces the final failure", async () => {
    recorded.length = 0;
    const failing = client({
      fetch: async (input: string | URL | Request, init?: RequestInit) => {
        recorded.push({ method: init?.method ?? "GET", path: String(input), query: "", body: "", ifMatch: null });
        return new Response("nope", { status: 503 });
      },
    });
    await expect(failing.call("Workspace_ListByService", { pathParams: SERVICE })).rejects.toThrow("503");
    expect(recorded.length).toBe(2);
  });

  test("rejects unsafe path parameters", () => {
    expect(() => client().buildUrl(`${WORKSPACE}/{workspaceId}`, { workspaceId: "../escape" })).toThrow(
      "Unsafe path parameter"
    );
  });

  test("rejects an unknown operation id", async () => {
    await expect(client().call("Nope_Not_Real")).rejects.toThrow("Unknown operation");
  });

  test("attaches a bearer token to requests", async () => {
    recorded.length = 0;
    const authoring = client({ accessToken: "secret-token" });
    await authoring.request("GET", `${WORKSPACE}/author`);
    const seen = await authoring.request<{ authorization: string }>("GET", `${WORKSPACE}/author`);
    expect(seen.data.authorization).toBe("Bearer secret-token");
  });
});

describe("MCP", () => {
  test("exposes one tool per endpoint with a Zod schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(ENDPOINT_ROWS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("derives path parameters into the tool schema", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "WorkspaceApiOperationPolicy_Get");
    expect(tool).toBeDefined();
    const parsed = tool?.inputSchema.safeParse({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "apim-1",
      workspaceId: "ws-1",
      apiId: "api-1",
      operationId: "op-1",
      policyId: "policy",
    });
    expect(parsed?.success).toBe(true);
    const rejected = tool?.inputSchema.safeParse({ subscriptionId: "sub-1" });
    expect(rejected?.success).toBe(false);
  });

  test("runs a tool handler against the mock server", async () => {
    recorded.length = 0;
    const serverInstance = (await import("../src/mcp")).createMcpServer(client());
    const result = await serverInstance.callTool("workspace_list_by_service", { ...SERVICE, query: { $top: 5 } });
    expect(result.isError).toBeUndefined();
    expect(recorded[0]?.path).toBe(WORKSPACE);
    expect(recorded[0]?.query).toContain("%24top=5");
  });

  test("returns an error result for invalid tool input", async () => {
    const result = await MCP_SERVER.callTool("workspace_list_by_service", { subscriptionId: "" });
    expect(result.isError).toBe(true);
  });

  test("returns an error result for an unknown tool", async () => {
    const result = await MCP_SERVER.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
  });
});
