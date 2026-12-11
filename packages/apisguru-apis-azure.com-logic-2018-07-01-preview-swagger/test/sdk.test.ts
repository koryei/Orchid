import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, LogicClient, SDK_ENDPOINTS, createClient, findEndpoint } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, schemaFor, toolName } from "../src/mcp";

interface Recorded {
  method: string;
  pathname: string;
  search: URLSearchParams;
  headers: Headers;
  body: string;
}

type Handler = (request: Recorded, call: number) => Response | Promise<Response>;

let server: ReturnType<typeof Bun.serve> | null = null;
let baseUrl = "";
let requests: Recorded[] = [];
let handler: Handler = () => Response.json({});

function jsonBody(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

beforeEach(() => {
  requests = [];
  handler = () => jsonBody({ ok: true });
  server = Bun.serve({
    port: 0,
    fetch: async (req) => {
      const url = new URL(req.url);
      const recorded: Recorded = {
        method: req.method,
        pathname: url.pathname,
        search: url.searchParams,
        headers: new Headers(req.headers),
        body: await req.text(),
      };
      requests.push(recorded);
      return handler(recorded, requests.length);
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterEach(() => {
  server?.stop(true);
  server = null;
});

function client(options: Partial<ConstructorParameters<typeof LogicClient>[0]> = {}): LogicClient {
  return new LogicClient({ baseUrl, maxRetries: 0, ...options });
}

describe("endpoint table", () => {
  test("exposes every operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.length).toBe(93);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    expect(findEndpoint("Workflows_ListByResourceGroup")?.[0]).toBe("GET");
    expect(findEndpoint("does_not_exist")).toBeUndefined();
  });
});

describe("LogicClient", () => {
  test("substitutes path parameters and sends query parameters", async () => {
    handler = () => jsonBody({ value: [{ name: "wf" }] });
    const workflows = await client({ query: { "api-version": "2018-07-01-preview" } }).call(
      "Workflows_ListByResourceGroup",
      { pathParams: { subscriptionId: "sub-1", resourceGroupName: "rg one" }, query: { $top: 5 } }
    );
    expect(workflows).toEqual({ value: [{ name: "wf" }] });
    expect(requests).toHaveLength(1);
    const [request] = requests;
    expect(request?.method).toBe("GET");
    expect(request?.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg%20one/providers/Microsoft.Logic/workflows"
    );
    expect(request?.search.get("api-version")).toBe("2018-07-01-preview");
    expect(request?.search.get("$top")).toBe("5");
    expect(request?.headers.get("Accept")).toBe("application/json");
  });

  test("sends a JSON body for PUT and returns the decoded payload", async () => {
    handler = () => jsonBody({ id: "created" }, 201);
    const result = await client().call("Workflows_CreateOrUpdate", {
      pathParams: { subscriptionId: "s", resourceGroupName: "r", workflowName: "w" },
      body: { location: "westus", properties: {} },
    });
    expect(result).toEqual({ id: "created" });
    const [request] = requests;
    expect(request?.method).toBe("PUT");
    expect(request?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(request?.body ?? "{}")).toEqual({ location: "westus", properties: {} });
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    handler = (_request, call) =>
      call === 1 ? jsonBody({ message: "slow" }, 429, { "Retry-After": "0" }) : jsonBody({ ok: true });
    const result = await client({ maxRetries: 2 }).call("Operations_List");
    expect(result).toEqual({ ok: true });
    expect(requests).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting 503 retries", async () => {
    handler = () => jsonBody({ message: "down" }, 503);
    const error = await client({ maxRetries: 1 }).call("Operations_List").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(requests).toHaveLength(2);
  });

  test("does not retry 4xx errors and rejects malformed JSON", async () => {
    handler = () => jsonBody({ message: "unauthorized" }, 401);
    await expect(client({ maxRetries: 3 }).call("Operations_List")).rejects.toThrow("HTTP 401");
    expect(requests).toHaveLength(1);
    handler = () => new Response("{not-json", { status: 200 });
    await expect(client().call("Operations_List")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, unknown operations and cross-origin bases", async () => {
    await expect(client().call("Workflows_Get", { pathParams: { subscriptionId: "s" } })).rejects.toThrow(
      "Missing path parameter: resourceGroupName"
    );
    await expect(client().call("Nope_Operation")).rejects.toThrow("Unknown operationId: Nope_Operation");
    expect(() => createClient({ baseUrl: "ftp://example.test" }).buildUrl("/operations")).toThrow(
      "Unsupported protocol"
    );
    expect(requests).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("generates strict Zod schemas from path templates", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const schema = schemaFor("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Logic/workflows");
    const parsed = schema.safeParse({ subscriptionId: "sub" });
    expect(parsed.success).toBe(true);
    expect(schema.safeParse({ subscriptionId: "" }).success).toBe(false);
    expect(schema.safeParse({ unexpected: "x" }).success).toBe(false);
    expect(toolName("Workflows_ListByResourceGroup")).toBe("workflows_list_by_resource_group");
  });

  test("tool handler executes the SDK call through the mock server", async () => {
    handler = () => jsonBody({ value: [] });
    const tools = createMcpTools(client());
    const tool = tools.find((entry) => entry.operationId === "WorkflowRuns_List");
    if (!tool) {
      throw new Error("WorkflowRuns_List tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "s",
      resourceGroupName: "r",
      workflowName: "w",
      query: { $top: 1 },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[]}');
    expect(requests[0]?.pathname).toBe(
      "/subscriptions/s/resourceGroups/r/providers/Microsoft.Logic/workflows/w/runs"
    );
    expect(requests[0]?.search.get("$top")).toBe("1");
  });

  test("server reports validation and HTTP failures as tool errors", async () => {
    handler = () => jsonBody({ message: "forbidden" }, 403);
    const mcp = createMcpServer(client());
    const invalid = await mcp.callTool("workflow_runs_list", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    const failure = await mcp.callTool("workflow_runs_list", {
      subscriptionId: "s",
      resourceGroupName: "r",
      workflowName: "w",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
    const unknown = await mcp.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(mcp.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
