import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  MCP_TOOLS,
  OrchidClient,
  SDK_ENDPOINTS,
  createMcpServer,
  createMcpTools,
  pathParamNames,
} from "../src/index";

interface RecordedRequest {
  method: string;
  path: string;
  query: string;
  authorization: string;
  body: string;
}

const recorded: RecordedRequest[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = await request.text();
      recorded.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        authorization: request.headers.get("authorization") ?? "",
        body,
      });
      if (url.pathname === "/v1/offerings/missing") {
        return Response.json(
          { error: { name: "ObjectNotFoundError", details: "The offering was not found." } },
          { status: 404 }
        );
      }
      if (url.pathname === "/v1/users/empty") {
        return new Response(null, { status: 204 });
      }
      if (url.pathname === "/v1/org") {
        return Response.json({ id: "org-1", name: "Acme Learning" });
      }
      if (url.pathname === "/v1/courses/c-1") {
        return Response.json({ id: "c-1", name: "Intro to Orchid", tasksEnabled: true });
      }
      if (request.method === "POST" && url.pathname === "/v1/offerings") {
        return Response.json({ id: "off-9", name: "New Offering" }, { status: 201 });
      }
      if (request.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      return Response.json({ ok: true, path: url.pathname });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}/v1`;
});

afterAll(() => {
  server.stop(true);
});

function makeClient(): OrchidClient {
  return new OrchidClient({ baseUrl, apiKey: "token-123", timeoutMs: 5000 });
}

describe("SDK endpoint manifest", () => {
  test("exposes every endpoint with method, path and operationId", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(80);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(typeof endpoint.method).toBe("string");
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
  });

  test("extracts path parameter names from templates", () => {
    expect(pathParamNames("/offerings/{offeringId}/groups/{groupId}/learners")).toEqual([
      "offeringId",
      "groupId",
    ]);
    expect(pathParamNames("/org")).toEqual([]);
  });
});

describe("OrchidClient HTTP behaviour", () => {
  test("GET expands path parameters and sends the authorization header", async () => {
    recorded.length = 0;
    const client = makeClient();
    const data = await client.call<{ id: string; name: string }>("getOrganisation");
    expect(data.name).toBe("Acme Learning");
    expect(recorded[0]?.method).toBe("GET");
    expect(recorded[0]?.path).toBe("/v1/org");
    expect(recorded[0]?.authorization).toBe("token-123");
  });

  test("GET encodes path params and serialises query parameters", async () => {
    recorded.length = 0;
    const client = makeClient();
    await client.call("getOfferingsSummary", {
      query: { $top: 10, $filter: "start gt 2024" },
    });
    const request = recorded[0];
    expect(request?.path).toBe("/v1/offerings/summary");
    expect(request?.query).toContain("%24top=10");
    expect(request?.query).toContain("start+gt+2024");
  });

  test("POST sends a JSON body and returns the parsed payload", async () => {
    recorded.length = 0;
    const client = makeClient();
    const created = await client.call<{ id: string }>("createOffering", {
      body: { name: "New Offering", start: "2024-01-01T00:00:00Z" },
    });
    expect(created.id).toBe("off-9");
    expect(recorded[0]?.method).toBe("POST");
    expect(JSON.parse(recorded[0]?.body ?? "{}")).toEqual({
      name: "New Offering",
      start: "2024-01-01T00:00:00Z",
    });
  });

  test("DELETE with a 204 response resolves to undefined", async () => {
    const client = makeClient();
    const result = await client.call("removeOfferingUser", {
      pathParams: { offeringId: "off-1", userEmail: "learner@example.com" },
    });
    expect(result).toBeUndefined();
  });

  test("non-2xx responses raise ApiError carrying the server details", async () => {
    const client = makeClient();
    let caught: unknown;
    try {
      await client.call("getOffering", { pathParams: { offeringId: "missing" } });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    const apiError = caught as ApiError;
    expect(apiError.status).toBe(404);
    expect(apiError.message).toContain("ObjectNotFoundError");
  });

  test("a missing path parameter is rejected before any request", async () => {
    const client = makeClient();
    await expect(client.call("getOffering")).rejects.toThrow(/Missing path parameter/);
  });

  test("an aborted signal rejects the request", async () => {
    const client = makeClient();
    const controller = new AbortController();
    controller.abort();
    await expect(client.call("getOrganisation", { signal: controller.signal })).rejects.toThrow();
  });
});

describe("MCP server", () => {
  test("registers one tool per endpoint with a Zod schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.method.length).toBeGreaterThan(0);
      expect(tool.path.startsWith("/")).toBe(true);
    }
  });

  test("generates required path parameter schemas from the path template", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "getCoursePermissions");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ contentId: "c-1" }).success).toBe(true);
  });

  test("handler executes the underlying SDK call through a mock server", async () => {
    const server2 = createMcpServer(makeClient());
    const result = await server2.callTool("get_course", { contentId: "c-1" });
    expect(result.isError).toBeFalsy();
    expect(result.content[0]?.text).toContain("Intro to Orchid");
  });

  test("handler reports validation errors for malformed input", async () => {
    const tools = createMcpTools(makeClient());
    const tool = tools.find((entry) => entry.operationId === "getOffering");
    const result = await tool?.handler({});
    expect(result?.isError).toBe(true);
  });

  test("unknown tool names return an error result", async () => {
    const server2 = createMcpServer(makeClient());
    const result = await server2.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unknown tool");
  });
});
