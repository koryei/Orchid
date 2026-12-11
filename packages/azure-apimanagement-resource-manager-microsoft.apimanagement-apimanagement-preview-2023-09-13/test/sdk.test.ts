import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, ApiManagementClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  method: string;
  path: string;
  query: URLSearchParams;
  headers: Headers;
  body: string;
}

const calls: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let failNext = 0;

const TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalRevisions";
const REVISION_PATH =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/portalRevisions";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = await request.text();
      calls.push({ method: request.method, path: url.pathname, query: url.searchParams, headers: request.headers, body });

      if (failNext > 0) {
        failNext -= 1;
        return new Response(JSON.stringify({ error: { code: "TooManyRequests" } }), {
          status: 429,
          headers: { "Content-Type": "application/json", "Retry-After": "0" },
        });
      }
      if (url.searchParams.get("api-version") === null) {
        return new Response(JSON.stringify({ error: { code: "BadRequest" } }), { status: 400 });
      }
      if (url.pathname === REVISION_PATH) {
        return new Response(JSON.stringify({ value: [{ id: "r1", properties: { isCurrent: true } }], count: 1 }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (request.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: "\"abc123\"" } });
      }
      if (request.method === "PUT") {
        return new Response(JSON.stringify({ id: "r2", properties: { description: "created" } }), { status: 201 });
      }
      if (request.method === "PATCH") {
        return new Response(JSON.stringify({ id: "r2", properties: { isCurrent: true } }), { status: 200 });
      }
      return new Response(JSON.stringify({ id: "r1", properties: { description: "first" } }), { status: 200 });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function newClient(extra: { accessToken?: string; maxRetries?: number } = {}): ApiManagementClient {
  return new ApiManagementClient({ baseUrl, accessToken: extra.accessToken ?? "token-1", maxRetries: extra.maxRetries ?? 0 });
}

const service = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };
const revision = { ...service, portalRevisionId: "rev-1" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${TEMPLATE}`,
      `HEAD ${TEMPLATE}/{portalRevisionId}`,
      `GET ${TEMPLATE}/{portalRevisionId}`,
      `PUT ${TEMPLATE}/{portalRevisionId}`,
      `PATCH ${TEMPLATE}/{portalRevisionId}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("ApiManagementClient", () => {
  test("listByService sends api-version, auth header and OData query", async () => {
    calls.length = 0;
    const result = await newClient().listByService(service, { $filter: "isCurrent eq true", $top: 5 });
    expect(result.count).toBe(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.path).toBe(REVISION_PATH);
    expect(calls[0]?.query.get("api-version")).toBe("2023-09-01-preview");
    expect(calls[0]?.query.get("$filter")).toBe("isCurrent eq true");
    expect(calls[0]?.query.get("$top")).toBe("5");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("get returns a revision and encodes path parameters", async () => {
    calls.length = 0;
    const revisionDoc = await newClient().get({ ...revision, portalRevisionId: "rev 1/2" });
    expect(revisionDoc.properties?.description).toBe("first");
    expect(calls[0]?.path).toBe(`${REVISION_PATH}/rev%201%2F2`);
  });

  test("getEntityTag returns the ETag from a HEAD response", async () => {
    calls.length = 0;
    const tag = await newClient().getEntityTag(revision);
    expect(calls[0]?.method).toBe("HEAD");
    expect(tag.status).toBe(200);
    expect(tag.etag).toBe("\"abc123\"");
  });

  test("createOrUpdate PUTs a JSON body", async () => {
    calls.length = 0;
    const created = await newClient().createOrUpdate(revision, { properties: { description: "created" } });
    expect(created.id).toBe("r2");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { description: "created" } });
  });

  test("update defaults If-Match to *", async () => {
    calls.length = 0;
    await newClient().update(revision, { properties: { isCurrent: true } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("retries 429 then succeeds", async () => {
    calls.length = 0;
    failNext = 1;
    const client = new ApiManagementClient({ baseUrl, maxRetries: 1, baseDelayMs: 1 });
    const result = await client.get(revision);
    expect(result.id).toBe("r1");
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError for non-retryable failures", async () => {
    const client = new ApiManagementClient({ baseUrl, apiVersion: "", maxRetries: 0 });
    const error = await client.get(revision).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
    }
  });

  test("rejects non-http protocols", () => {
    const client = new ApiManagementClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(REVISION_PATH)).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict schemas", () => {
    expect(MCP_TOOLS).toHaveLength(5);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    calls.length = 0;
    const tools = createMcpTools(newClient());
    const tool = tools.find((entry) => entry.operationId === "PortalRevision_ListByService");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({ ...service, top: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("\"count\":1");
    expect(calls[0]?.query.get("$top")).toBe("1");
  });

  test("update tool validates input and reports HTTP failures", async () => {
    const mcp = createMcpServer(new ApiManagementClient({ baseUrl, apiVersion: "", maxRetries: 0 }));
    const invalid = await mcp.callTool("portal_revision_update", { ...revision, body: { isCurrent: "yes" } });
    expect(invalid.isError).toBe(true);
    const failure = await mcp.callTool("portal_revision_update", { ...revision, body: { isCurrent: true } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const mcp = createMcpServer(newClient());
    const result = await mcp.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(mcp.listTools()).toHaveLength(5);
  });
});
