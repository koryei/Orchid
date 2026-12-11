import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS } from "../src/client";
import { ENDPOINT_TABLE } from "../src/endpoints";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Captured {
  method: string;
  pathname: string;
  search: URLSearchParams;
  body: string;
  contentType: string | null;
  authorization: string | null;
}

const captured: Captured[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let flakyHits = 0;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = await request.text();
      captured.push({
        method: request.method,
        pathname: url.pathname,
        search: url.searchParams,
        body,
        contentType: request.headers.get("content-type"),
        authorization: request.headers.get("authorization"),
      });
      if (url.searchParams.get("Flaky") === "1") {
        flakyHits += 1;
        if (flakyHits < 2) {
          return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
        }
        return Response.json({ ok: true, hits: flakyHits });
      }
      if (url.searchParams.get("Broken") === "1") {
        return new Response("{not json", { status: 200 });
      }
      if (url.searchParams.get("Fail") === "1") {
        return new Response("boom", { status: 400 });
      }
      if (request.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      return Response.json({ method: request.method, path: url.pathname, echo: body });
    },
  });
  baseUrl = server.url.origin;
});

afterAll(() => {
  server.stop(true);
});

function client(): OrchidClient {
  return new OrchidClient({ baseUrl, username: "AC123", password: "token", baseDelayMs: 1 });
}

describe("endpoint table", () => {
  test("SDK_ENDPOINTS covers every table row exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(ENDPOINT_TABLE.length);
    expect(SDK_ENDPOINTS.length).toBe(99);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(ENDPOINT_TABLE.length);
    expect(keys.has("GET /Sync/Services")).toBe(true);
    expect(keys.has("DELETE /wireless/RatePlans/{Sid}")).toBe(true);
  });

  test("MCP tool catalogue mirrors the SDK endpoints with real schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
    const tool = MCP_TOOLS.find((t) => t.operationId === "FetchSyncDocument");
    expect(tool?.name).toBe("fetch_sync_document");
    expect(tool?.inputSchema.safeParse({ ServiceSid: "IS1", Sid: "ET1" }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ ServiceSid: "IS1" }).success).toBe(false);
  });
});

describe("SDK client", () => {
  test("GET list sends query parameters and basic auth", async () => {
    captured.length = 0;
    const data = await client().call<{ method: string }>("ListSyncService", {
      query: { PageSize: 5, Page: 0 },
    });
    expect(data.method).toBe("GET");
    const seen = captured[0];
    expect(seen?.method).toBe("GET");
    expect(seen?.pathname).toBe("/Sync/Services");
    expect(seen?.search.get("PageSize")).toBe("5");
    expect(seen?.search.get("Page")).toBe("0");
    expect(seen?.authorization).toBe(`Basic ${btoa("AC123:token")}`);
  });

  test("POST encodes the form body and sets the content type", async () => {
    captured.length = 0;
    await client().call("CreateSyncService", { body: { FriendlyName: "svc", AclEnabled: true } });
    const seen = captured[0];
    expect(seen?.method).toBe("POST");
    expect(seen?.contentType).toContain("application/x-www-form-urlencoded");
    expect(seen?.body).toBe("FriendlyName=svc&AclEnabled=true");
  });

  test("path parameters are filled and encoded", async () => {
    captured.length = 0;
    await client().call("FetchSyncDocument", { path: { ServiceSid: "IS1", Sid: "a b/c" } });
    expect(captured[0]?.pathname).toBe("/Sync/Services/IS1/Documents/a%20b%2Fc");
  });

  test("DELETE without a body resolves to an empty payload", async () => {
    const result = await client().call("DeleteSyncService", { path: { Sid: "IS9" } });
    expect(result).toBeUndefined();
  });

  test("429 responses are retried with Retry-After", async () => {
    flakyHits = 0;
    const data = await client().call<{ ok: boolean; hits: number }>("ListSyncService", {
      query: { Flaky: 1 },
    });
    expect(data.ok).toBe(true);
    expect(data.hits).toBe(2);
  });

  test("non-2xx responses raise ApiError with the status", async () => {
    const error = await client()
      .call("ListSyncService", { query: { Fail: 1 } })
      .catch((reason: unknown) => reason);
    expect(error instanceof ApiError).toBe(true);
    expect((error as ApiError).status).toBe(400);
  });

  test("malformed JSON on a 2xx response raises ApiError", async () => {
    const error = await client()
      .call("ListSyncService", { query: { Broken: 1 } })
      .catch((reason: unknown) => reason);
    expect(error instanceof ApiError).toBe(true);
  });

  test("path traversal parameters are rejected before any request", async () => {
    await expect(
      client().call("FetchSyncDocument", { path: { ServiceSid: "..", Sid: "ET1" } })
    ).rejects.toThrow(/Illegal path parameter/);
  });
});

describe("MCP server", () => {
  test("callTool executes a handler and returns text content", async () => {
    captured.length = 0;
    const mcp = createMcpServer(client());
    const result = await mcp.callTool("create_sync_service", { body: { FriendlyName: "mcp" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.type).toBe("text");
    expect(result.content[0]?.text).toContain("POST");
    expect(captured[0]?.body).toBe("FriendlyName=mcp");
  });

  test("callTool reports schema violations and unknown tools as errors", async () => {
    const mcp = createMcpServer(client());
    const invalid = await mcp.callTool("fetch_sync_document", { ServiceSid: "IS1" });
    expect(invalid.isError).toBe(true);
    const missing = await mcp.callTool("does_not_exist", {});
    expect(missing.isError).toBe(true);
    expect(mcp.listTools().length).toBe(99);
  });
});
