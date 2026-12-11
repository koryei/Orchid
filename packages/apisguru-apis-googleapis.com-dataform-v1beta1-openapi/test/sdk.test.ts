import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Recorded {
  method: string;
  path: string;
  query: string;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      recorded.push({ method: request.method, path: url.pathname, query: url.search });
      if (url.pathname === "/boom") {
        return new Response(JSON.stringify({ error: { message: "nope" } }), {
          status: 404,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.pathname.includes(":cancel")) {
        return new Response("", { status: 200 });
      }
      return new Response(
        JSON.stringify({
          method: request.method,
          path: url.pathname,
          query: url.search,
          auth: request.headers.get("authorization") ?? "",
          contentType: request.headers.get("content-type") ?? "",
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(): OrchidClient {
  return new OrchidClient({ baseUrl, accessToken: "test-token", maxRetries: 0 });
}

describe("SDK", () => {
  test("exposes every OpenAPI operation in SDK_ENDPOINTS", () => {
    expect(SDK_ENDPOINTS.length).toBe(43);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.has("GET /v1beta1/{name}")).toBe(true);
    expect(keys.has("POST /v1beta1/{workspace}:writeFile")).toBe(true);
    expect(keys.has("GET /v1beta1/{resource}:getIamPolicy")).toBe(true);
    expect(keys.has("GET /v1beta1/{name}/locations")).toBe(true);
  });

  test("GET fills the path parameter and sends the bearer token", async () => {
    const result = (await client().call("GET", "/v1beta1/{name}", {
      pathParams: { name: "projects/demo/locations/us" },
      query: { pageSize: 3 },
    })) as Record<string, unknown>;
    expect(result.path).toBe("/v1beta1/projects/demo/locations/us");
    expect(result.query).toBe("?pageSize=3");
    expect(result.auth).toBe("Bearer test-token");
  });

  test("POST serializes the JSON body and hits the exact template path", async () => {
    const result = (await client().call("POST", "/v1beta1/{parent}/repositories", {
      pathParams: { parent: "projects/demo/locations/us" },
      query: { repositoryId: "repo-1" },
      body: { displayName: "Repo" },
    })) as Record<string, unknown>;
    expect(result.method).toBe("POST");
    expect(result.path).toBe("/v1beta1/projects/demo/locations/us/repositories");
    expect(result.query).toBe("?repositoryId=repo-1");
    expect(result.contentType).toBe("application/json");
  });

  test("callOperation resolves an operationId from the endpoint table", async () => {
    const result = (await client().callOperation(
      "dataform.projects.locations.repositories.workspaces.delete",
      { pathParams: { name: "projects/demo/locations/us/repositories/r/workspaces/w" } }
    )) as Record<string, unknown>;
    expect(result.method).toBe("DELETE");
    expect(result.path).toBe("/v1beta1/projects/demo/locations/us/repositories/r/workspaces/w");
  });

  test("non-2xx responses raise ApiError with the status", async () => {
    const error = await client()
      .call("GET", "/boom")
      .catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    expect((error as ApiError).status).toBe(404);
  });

  test("buildUrl rejects unsupported protocols", () => {
    const insecure = new OrchidClient({ baseUrl: "ftp://files.example.com" });
    expect(() => insecure.buildUrl("/v1beta1/repositories")).toThrow();
  });
});

describe("MCP server", () => {
  test("MCP_TOOLS covers every SDK endpoint with a Zod schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
  });

  test("tool schema validates path parameters", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId.endsWith("workspaces.get"));
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "projects/demo" }).success).toBe(true);
  });

  test("handler calls the API through the SDK client", async () => {
    const mcp = createMcpServer(client());
    const tool = MCP_TOOLS.find((entry) => entry.operationId.endsWith("workspaces.get"));
    expect(tool).toBeDefined();
    const result = await mcp.callTool(tool?.name ?? "", {
      name: "projects/demo",
      query: { fields: "name" },
    });
    expect(result.isError).toBeUndefined();
    const payload = JSON.parse(result.content[0]?.text ?? "{}") as Record<string, unknown>;
    expect(payload.path).toBe("/v1beta1/projects/demo");
    expect(payload.query).toBe("?fields=name");
  });

  test("handler reports invalid input as an error result", async () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId.endsWith("workspaces.get"));
    const result = await createMcpServer(client()).callTool(tool?.name ?? "", {});
    expect(result.isError).toBe(true);
  });

  test("unknown tool names are reported", async () => {
    const result = await createMcpServer(client()).callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unknown tool");
  });

  test("records every request against the mock server", () => {
    expect(recorded.length).toBeGreaterThan(0);
    expect(recorded.every((entry) => entry.path.startsWith("/"))).toBe(true);
  });
});
