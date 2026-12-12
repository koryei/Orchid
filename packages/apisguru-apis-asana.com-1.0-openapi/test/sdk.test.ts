import { afterEach, describe, expect, test } from "bun:test";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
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
  readonly method: string;
  readonly url: string;
  readonly authorization: string | undefined;
  readonly body: string;
}

interface MockOptions {
  /** Status returned for every request once `failuresLeft` is exhausted. */
  status?: number;
  /** Number of 429 responses served before the success/status response. */
  failures?: number;
}

interface MockState {
  requests: RecordedRequest[];
  failuresLeft: number;
  status: number;
  server: Server;
  baseUrl: string;
}

const active: MockState[] = [];

async function startMock(options: MockOptions = {}): Promise<MockState> {
  const state: MockState = {
    requests: [],
    failuresLeft: options.failures ?? 0,
    status: options.status ?? 200,
    server: createServer(),
    baseUrl: "",
  };
  state.server.on("request", (req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => {
      state.requests.push({
        method: req.method ?? "GET",
        url: req.url ?? "/",
        authorization: req.headers.authorization,
        body: Buffer.concat(chunks).toString("utf8"),
      });
      if (state.failuresLeft > 0) {
        state.failuresLeft -= 1;
        res.writeHead(429, { "Content-Type": "application/json", "Retry-After": "0" });
        res.end(JSON.stringify({ errors: [{ message: "rate limited" }] }));
        return;
      }
      if (state.status >= 400) {
        res.writeHead(state.status, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ errors: [{ message: "Not found" }] }));
        return;
      }
      res.writeHead(state.status, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ data: { gid: "1200", resource_type: "task" } }));
    });
  });
  await new Promise<void>((resolve) => {
    state.server.listen(0, "127.0.0.1", resolve);
  });
  const address = state.server.address() as AddressInfo;
  state.baseUrl = `http://127.0.0.1:${address.port}/api/1.0`;
  active.push(state);
  return state;
}

afterEach(async () => {
  while (active.length > 0) {
    const state = active.pop();
    if (!state) continue;
    state.server.closeAllConnections();
    await new Promise<void>((resolve) => {
      state.server.close(() => resolve());
    });
  }
});

describe("SDK endpoint manifest", () => {
  test("covers 100% of the Asana OpenAPI operations with unique operationIds", () => {
    expect(SDK_ENDPOINTS.length).toBe(167);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.some((e) => e.method === "GET" && e.path === "/tasks/{task_gid}")).toBe(true);
    expect(SDK_ENDPOINTS.some((e) => e.method === "POST" && e.path === "/batch")).toBe(true);
  });

  test("extracts path placeholder names in order", () => {
    expect(pathParamNames("/projects/{project_gid}/sections/{section_gid}")).toEqual([
      "project_gid",
      "section_gid",
    ]);
    expect(pathParamNames("/workspaces")).toEqual([]);
  });
});

describe("OrchidClient over a stateful mock HTTP server", () => {
  test("sends bearer auth, path params and query params for a GET request", async () => {
    const mock = await startMock();
    const client = new OrchidClient({ baseUrl: mock.baseUrl, token: "secret-token" });
    const result = await client.request<{ data: { gid: string } }>("GET", "/tasks/{task_gid}", {
      path: { task_gid: "1200" },
      query: { opt_fields: ["name", "completed"], limit: 5 },
    });
    expect(result.data.gid).toBe("1200");
    expect(mock.requests.length).toBe(1);
    const recorded = mock.requests[0];
    expect(recorded?.method).toBe("GET");
    expect(recorded?.authorization).toBe("Bearer secret-token");
    expect(recorded?.url).toBe("/api/1.0/tasks/1200?opt_fields=name%2Ccompleted&limit=5");
  });

  test("serialises JSON bodies for POST and resolves operations by operationId", async () => {
    const mock = await startMock();
    const client = new OrchidClient({ baseUrl: mock.baseUrl });
    await client.call("createTask", { body: { data: { name: "Write tests" } } });
    const recorded = mock.requests[0];
    expect(recorded?.method).toBe("POST");
    expect(recorded?.url).toBe("/api/1.0/tasks");
    expect(JSON.parse(recorded?.body ?? "{}")).toEqual({ data: { name: "Write tests" } });
  });

  test("retries 429 responses and then succeeds", async () => {
    const mock = await startMock({ failures: 2 });
    const client = new OrchidClient({ baseUrl: mock.baseUrl, maxRetries: 3, baseDelayMs: 1 });
    const result = await client.request<{ data: { gid: string } }>("GET", "/users/me");
    expect(result.data.gid).toBe("1200");
    expect(mock.requests.length).toBe(3);
  });

  test("throws ApiError with status and parsed body on 4xx", async () => {
    const mock = await startMock({ status: 404 });
    const client = new OrchidClient({ baseUrl: mock.baseUrl, maxRetries: 0 });
    let caught: unknown = null;
    try {
      await client.request("GET", "/tasks/{task_gid}", { path: { task_gid: "404" } });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    const apiError = caught as ApiError;
    expect(apiError.status).toBe(404);
    expect(apiError.body).toEqual({ errors: [{ message: "Not found" }] });
  });

  test("rejects missing path parameters and header injection", async () => {
    const mock = await startMock();
    const client = new OrchidClient({ baseUrl: mock.baseUrl, headers: { "X-Bad": "a\r\nb" } });
    expect(() => client.buildUrl("/tasks/{task_gid}", {})).toThrow(/Missing path parameter/);
    expect(() => client.buildUrl("/tasks/1", {}, {})).not.toThrow();
    await expect(client.request("GET", "/tasks/1")).rejects.toThrow(/CRLF/);
  });
});

describe("Semantic MCP server", () => {
  test("exposes one tool per endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({}).success).toBe(!tool.path.includes("{"));
    }
  });

  test("handler executes the SDK call and returns text content", async () => {
    const mock = await startMock();
    const server = createMcpServer(new OrchidClient({ baseUrl: mock.baseUrl, token: "t" }));
    const result = await server.callTool("get_task", { path: { task_gid: "1200" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.type).toBe("text");
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      data: { gid: "1200", resource_type: "task" },
    });
    expect(mock.requests[0]?.url).toBe("/api/1.0/tasks/1200");
  });

  test("handler reports validation and HTTP errors without throwing", async () => {
    const mock = await startMock({ status: 500 });
    const tools = createMcpTools(new OrchidClient({ baseUrl: mock.baseUrl, maxRetries: 0 }));
    const tool = tools.find((entry) => entry.operationId === "getTask");
    expect(tool).toBeDefined();
    const missing = await tool?.handler({});
    expect(missing?.isError).toBe(true);
    const failure = await tool?.handler({ path: { task_gid: "1" } });
    expect(failure?.isError).toBe(true);
    expect(failure?.content[0]?.text.startsWith("500:")).toBe(true);
    const unknown = await createMcpServer(new OrchidClient({ baseUrl: mock.baseUrl })).callTool(
      "not_a_tool",
      {}
    );
    expect(unknown.isError).toBe(true);
  });
});
