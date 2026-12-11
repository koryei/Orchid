import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  TaskRouterClient,
  configureMcp,
  createClient,
  findTool,
  MCP_TOOLS,
} from "../src/index.js";

interface Captured {
  method: string;
  pathname: string;
  search: URLSearchParams;
  authorization: string | null;
  contentType: string | null;
  body: string;
}

const captured: Captured[] = [];
let server: ReturnType<typeof Bun.serve>;
let client: TaskRouterClient;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "DELETE" ? "" : await request.text();
      captured.push({
        method: request.method,
        pathname: url.pathname,
        search: url.searchParams,
        authorization: request.headers.get("authorization"),
        contentType: request.headers.get("content-type"),
        body,
      });
      if (url.pathname.endsWith("/missing")) {
        return Response.json({ message: "not found" }, { status: 404 });
      }
      if (request.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      return Response.json({ sid: "WS00000000000000000000000000000001", path: url.pathname });
    },
  });
  client = createClient({
    accountSid: "AC00000000000000000000000000000001",
    authToken: "secret",
    baseUrl: `http://127.0.0.1:${server.port}`,
  });
  configureMcp(client);
});

afterAll(() => {
  server.stop(true);
});

describe("sdk", () => {
  test("exposes every operation in SDK_ENDPOINTS", () => {
    expect(SDK_ENDPOINTS.length).toBe(60);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /v1/Workspaces")).toBe(true);
    expect(keys.has("POST /v1/Workspaces/{WorkspaceSid}/Tasks")).toBe(true);
    expect(keys.has("GET /v1/Workspaces/{WorkspaceSid}/Workflows/{WorkflowSid}/Statistics")).toBe(true);
  });

  test("GET fills path parameters, query strings and basic auth", async () => {
    captured.length = 0;
    const result = await client.call<{ sid: string }>("FetchActivity", {
      WorkspaceSid: "WS00000000000000000000000000000001",
      Sid: "WA00000000000000000000000000000001",
    });
    expect(result.status).toBe(200);
    expect(result.data.sid).toBe("WS00000000000000000000000000000001");
    const [first] = captured;
    expect(first?.method).toBe("GET");
    expect(first?.pathname).toBe(
      "/v1/Workspaces/WS00000000000000000000000000000001/Activities/WA00000000000000000000000000000001"
    );
    expect(first?.authorization?.startsWith("Basic ")).toBe(true);
  });

  test("GET sends only declared query parameters", async () => {
    captured.length = 0;
    await client.call("ListTaskQueue", { WorkspaceSid: "WS1" }, {
      query: { FriendlyName: "Support", Bogus: "dropped", PageSize: 25 },
    });
    const [first] = captured;
    expect(first?.search.get("FriendlyName")).toBe("Support");
    expect(first?.search.get("PageSize")).toBe("25");
    expect(first?.search.get("Bogus")).toBeNull();
  });

  test("POST form-encodes the body", async () => {
    captured.length = 0;
    await client.call("CreateWorkspace", {}, { body: { FriendlyName: "Customer Support", MultiTaskEnabled: true } });
    const [first] = captured;
    expect(first?.method).toBe("POST");
    expect(first?.contentType).toContain("application/x-www-form-urlencoded");
    expect(first?.body).toBe("FriendlyName=Customer+Support&MultiTaskEnabled=true");
  });

  test("DELETE handles an empty 204 response", async () => {
    captured.length = 0;
    const result = await client.call("DeleteWorkspace", { Sid: "WS00000000000000000000000000000001" });
    expect(result.status).toBe(204);
    expect(result.data).toBeUndefined();
  });

  test("non-2xx responses raise ApiError", async () => {
    await expect(client.request("GET", "/missing")).rejects.toBeInstanceOf(ApiError);
  });

  test("missing path parameters are rejected before any request", () => {
    expect(() => client.describe("nope")).toThrow("unknown operation");
    expect(() => client.call("FetchWorkspace", {})).toThrow("missing path parameter");
  });
});

describe("mcp", () => {
  test("every operation has a tool with a zod schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
    expect(MCP_TOOLS.find((tool) => tool.name === "ListWorkspace")?.method).toBe("GET");
  });

  test("schemas require path parameters and allow query parameters", () => {
    const tool = findTool("FetchTask");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ WorkspaceSid: "WS1", Sid: "WT1" }).success
    ).toBe(true);
    const list = findTool("ListEvent");
    expect(list?.inputSchema.safeParse({ WorkspaceSid: "WS1", PageSize: 10 }).success).toBe(true);
  });

  test("handler executes the matching SDK call", async () => {
    captured.length = 0;
    const tool = findTool("FetchWorker");
    expect(tool).toBeDefined();
    const result = await tool?.handler({ WorkspaceSid: "WS1", Sid: "WK1" });
    expect(result?.status).toBe(200);
    const [first] = captured;
    expect(first?.method).toBe("GET");
    expect(first?.pathname).toBe("/v1/Workspaces/WS1/Workers/WK1");
  });
});
