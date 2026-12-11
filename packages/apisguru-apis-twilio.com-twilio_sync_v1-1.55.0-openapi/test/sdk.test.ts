import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, SDK_ENDPOINTS, SyncClient, pathParamsOf, sanitizePathParam } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, schemaForPath, toolNameFor } from "../src/mcp";
import { ENDPOINT_ROWS } from "../src/endpoints";

interface Recorded {
  method: string;
  pathname: string;
  search: string;
  contentType: string | null;
  body: string;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let failures = 0;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "DELETE" ? "" : await request.text();
      recorded.push({
        method: request.method,
        pathname: url.pathname,
        search: url.search,
        contentType: request.headers.get("content-type"),
        body,
      });
      if (url.pathname === "/flaky" && failures < 1) {
        failures += 1;
        return new Response("busy", { status: 503, headers: { "Retry-After": "0" } });
      }
      if (url.pathname === "/missing") {
        return Response.json({ code: 20404, message: "Not found" }, { status: 404 });
      }
      if (request.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      return Response.json({ ok: true, path: url.pathname, method: request.method });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(): SyncClient {
  return new SyncClient({ baseUrl, maxRetries: 1, baseDelayMs: 1 });
}

function toolFor(operationId: string) {
  const tool = createMcpTools(client()).find((entry) => entry.operationId === operationId);
  if (!tool) throw new Error(`missing tool for ${operationId}`);
  return tool;
}

describe("endpoint table", () => {
  test("SDK_ENDPOINTS mirrors every table row exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(ENDPOINT_ROWS.length);
    expect(SDK_ENDPOINTS.length).toBe(48);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(ENDPOINT_ROWS.length);
    expect(keys.has("POST /v1/Services/{ServiceSid}/Streams/{StreamSid}/Messages")).toBe(true);
    expect(keys.has("DELETE /v1/Services/{ServiceSid}/Maps/{MapSid}/Items/{Key}")).toBe(true);
  });

  test("path parameters are extracted in order", () => {
    expect(pathParamsOf("/v1/Services/{ServiceSid}/Maps/{MapSid}/Items/{Key}")).toEqual([
      "ServiceSid",
      "MapSid",
      "Key",
    ]);
    expect(pathParamsOf("/v1/Services")).toEqual([]);
  });
});

describe("SyncClient over a local mock server", () => {
  test("GET list endpoint returns parsed JSON", async () => {
    const res = await client().request("GET", "/v1/Services", { query: { PageSize: 20 } });
    expect(res).toEqual({ ok: true, path: "/v1/Services", method: "GET" });
    const last = recorded[recorded.length - 1] as Recorded;
    expect(last.search).toBe("?PageSize=20");
  });

  test("POST sends a form-encoded body", async () => {
    await client().request("POST", "/v1/Services", { body: { FriendlyName: "demo", AclEnabled: true } });
    const last = recorded[recorded.length - 1] as Recorded;
    expect(last.method).toBe("POST");
    expect(last.contentType).toContain("application/x-www-form-urlencoded");
    const form = new URLSearchParams(last.body);
    expect(form.get("FriendlyName")).toBe("demo");
    expect(form.get("AclEnabled")).toBe("true");
  });

  test("path parameters are substituted and encoded", async () => {
    await client().request("GET", "/v1/Services/{ServiceSid}/Documents/{Sid}", {
      pathParams: { ServiceSid: "IS123", Sid: "doc name" },
    });
    const last = recorded[recorded.length - 1] as Recorded;
    expect(last.pathname).toBe("/v1/Services/IS123/Documents/doc%20name");
  });

  test("DELETE with 204 resolves to undefined", async () => {
    const res = await client().request("DELETE", "/v1/Services/{Sid}", { pathParams: { Sid: "IS1" } });
    expect(res).toBeUndefined();
  });

  test("retryable 503 is retried then succeeds", async () => {
    const res = await client().request("GET", "/flaky");
    expect(res).toEqual({ ok: true, path: "/flaky", method: "GET" });
  });

  test("non-2xx raises ApiError with status and body", async () => {
    const error = await client()
      .request("GET", "/missing")
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(404);
    expect(apiError.body).toEqual({ code: 20404, message: "Not found" });
  });

  test("call() dispatches by operation id", async () => {
    const res = await client().call("FetchService", { pathParams: { Sid: "IS9" } });
    expect(res).toEqual({ ok: true, path: "/v1/Services/IS9", method: "GET" });
  });

  test("unsafe path parameters are rejected before any request", () => {
    expect(() => sanitizePathParam("../admin")).toThrow();
    expect(() => sanitizePathParam("a/b")).toThrow();
    expect(() => client().buildUrl("/v1/Services/{Sid}", {})).toThrow();
  });
});

describe("MCP tools", () => {
  test("every endpoint has a tool with a Zod schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
    expect(toolNameFor("ListSyncListItem")).toBe("list_sync_list_item");
    expect(toolNameFor("CreateStreamMessage")).toBe("create_stream_message");
  });

  test("schema is generated from path parameters", () => {
    const schema = schemaForPath("/v1/Services/{ServiceSid}/Lists/{ListSid}/Items/{Index}");
    expect(schema.safeParse({ ServiceSid: "IS1", ListSid: "ES1", Index: "3" }).success).toBe(true);
    expect(schema.safeParse({ ServiceSid: "IS1" }).success).toBe(false);
    expect(schema.safeParse({ ServiceSid: "IS1", ListSid: "ES1", Index: "../x" }).success).toBe(false);
  });

  test("handler executes the SDK call", async () => {
    const result = await toolFor("CreateSyncList").handler({
      ServiceSid: "IS77",
      body: { UniqueName: "mylist" },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("/v1/Services/IS77/Lists");
    const last = recorded[recorded.length - 1] as Recorded;
    expect(new URLSearchParams(last.body).get("UniqueName")).toBe("mylist");
  });

  test("handler reports validation errors instead of throwing", async () => {
    const result = await toolFor("FetchSyncMapItem").handler({ ServiceSid: "IS1" });
    expect(result.isError).toBe(true);
  });

  test("server callTool routes by tool name and rejects unknown tools", async () => {
    const mcp = createMcpServer(client());
    const ok = await mcp.callTool("fetch_service", { Sid: "IS5" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toContain("/v1/Services/IS5");
    const unknown = await mcp.callTool("nope", {});
    expect(unknown.isError).toBe(true);
    expect(mcp.listTools().length).toBe(ENDPOINT_ROWS.length);
  });
});
