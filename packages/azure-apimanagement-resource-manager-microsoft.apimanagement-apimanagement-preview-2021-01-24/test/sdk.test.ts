import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { ApiError, ApiManagementClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, createMcpServer, pathParamNames } from "../src/mcp";

interface Recorded {
  method: string;
  path: string;
  query: string;
  apiVersion: string | null;
  body: string;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

const SUB = "sub-1";
const RG = "rg-1";
const SVC = "svc-1";

const pathParams = {
  subscriptionId: SUB,
  resourceGroupName: RG,
  serviceName: SVC,
  apiId: "api-1",
  operationId: "op-1",
  policyId: "policy",
  tagId: "tag-1",
  releaseId: "rel-1",
  schemaId: "schema-1",
  diagnosticId: "diag-1",
  issueId: "issue-1",
  commentId: "comment-1",
  attachmentId: "attach-1",
  tagDescriptionId: "tagdesc-1",
};

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.body ? await new Response(request.body).text() : "";
      recorded.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        apiVersion: url.searchParams.get("api-version"),
        body,
      });
      if (url.pathname.includes("throttle")) {
        return new Response(JSON.stringify({ error: { message: "throttled" } }), {
          status: 429,
          headers: { "Retry-After": "0" },
        });
      }
      if (url.pathname.includes("broken")) {
        return new Response("{not-json", {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.pathname.includes("missing")) {
        return new Response(JSON.stringify({ error: { code: "NotFound" } }), {
          status: 404,
          headers: { "content-type": "application/json" },
        });
      }
      if (request.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: "\"etag-1\"" } });
      }
      if (request.method === "DELETE") {
        return new Response(null, { status: 200 });
      }
      return new Response(JSON.stringify({ id: url.pathname, method: request.method }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(): ApiManagementClient {
  return new ApiManagementClient({ baseUrl, baseDelayMs: 1, maxRetries: 1 });
}

describe("SDK", () => {
  it("exports one endpoint per OpenAPI operation with unique operation ids", () => {
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(SDK_ENDPOINTS.length).toBe(74);
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.method).toBe(entry.method.toUpperCase());
      expect(entry.path.startsWith("/subscriptions/{subscriptionId}")).toBe(true);
    }
  });

  it("dispatches a list operation and sends the api-version query", async () => {
    const result = await client().call<{ method: string }>("Api_ListByService", {
      pathParams: { subscriptionId: SUB, resourceGroupName: RG, serviceName: SVC },
      query: { $top: 10 },
    });
    expect(result.method).toBe("GET");
    const last = recorded[recorded.length - 1];
    expect(last?.path).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SVC}/apis`
    );
    expect(last?.apiVersion).toBe("2021-01-01-preview");
    expect(last?.query).toContain("%24top=10");
  });

  it("sends a JSON body on PUT and returns the parsed payload", async () => {
    const body = { displayName: "Echo API", path: "echo", protocols: ["https"] };
    const result = await client().call<{ method: string }>("Api_CreateOrUpdate", {
      pathParams: { ...pathParams },
      body,
      headers: { "If-Match": "*" },
    });
    expect(result.method).toBe("PUT");
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("PUT");
    expect(last?.body).toBe(JSON.stringify(body));
  });

  it("supports HEAD operations that return no body", async () => {
    const result = await client().call("Api_GetEntityTag", { pathParams: { ...pathParams } });
    expect(result).toBeUndefined();
    expect(recorded[recorded.length - 1]?.method).toBe("HEAD");
  });

  it("retries a 429 response and then succeeds", async () => {
    let attempts = 0;
    const flaky: ApiManagementClient = new ApiManagementClient({
      baseUrl,
      maxRetries: 1,
      baseDelayMs: 1,
      fetch: async (input, init) => {
        attempts += 1;
        if (attempts === 1) {
          return new Response("{}", { status: 429, headers: { "Retry-After": "0" } });
        }
        return fetch(input, init);
      },
    });
    const result = await flaky.call<{ method: string }>("Api_Get", { pathParams: { ...pathParams } });
    expect(attempts).toBe(2);
    expect(result.method).toBe("GET");
  });

  it("throws ApiError with the status for a 404 response", async () => {
    const failing: ApiManagementClient = new ApiManagementClient({
      baseUrl,
      maxRetries: 0,
      fetch: async () =>
        new Response(JSON.stringify({ error: { code: "NotFound" } }), {
          status: 404,
          headers: { "content-type": "application/json" },
        }),
    });
    let caught: unknown = null;
    try {
      await failing.call("Api_Get", { pathParams: { ...pathParams } });
    } catch (error) {
      caught = error;
    }
    expect(caught instanceof ApiError).toBe(true);
    expect((caught as ApiError).status).toBe(404);
  });

  it("rejects a path with an unresolved parameter", () => {
    expect(() => client().buildUrl("/apis/{apiId}")).toThrow();
  });

  it("rejects CRLF header injection", async () => {
    let caught: unknown = null;
    try {
      await client().call("Api_Get", {
        pathParams: { ...pathParams },
        headers: { "X-Test": "value\r\nInjected: 1" },
      });
    } catch (error) {
      caught = error;
    }
    expect(caught instanceof Error).toBe(true);
  });
});

describe("MCP", () => {
  it("exposes a tool per endpoint with a Zod schema and a handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      const names = pathParamNames(tool.path);
      const sample: Record<string, string> = {};
      for (const name of names) {
        sample[name] = "x";
      }
      expect(names.length).toBeGreaterThan(0);
      expect(tool.inputSchema.safeParse(sample).success).toBe(true);
      if (names.length > 0) {
        const partial: Record<string, string> = { ...sample };
        delete partial[names[0] as string];
        expect(tool.inputSchema.safeParse(partial).success).toBe(false);
      }
    }
  });

  it("runs a tool handler against the mock server", async () => {
    const mcp = createMcpServer(client());
    const tool = mcp.tools.find((entry) => entry.operationId === "Api_Get");
    expect(tool).toBeDefined();
    const result = await mcp.callTool(tool?.name ?? "", { ...pathParams });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.type).toBe("text");
    expect(result.content[0]?.text).toContain("/apis/api-1");
  });

  it("reports a validation error when a path parameter is missing", async () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "Api_Get");
    const result = await tool?.handler({});
    expect(result?.isError).toBe(true);
  });

  it("reports an unknown tool name", async () => {
    const result = await createMcpServer(client()).callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
  });
});
