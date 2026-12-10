import { describe, expect, test } from "bun:test";
import {
  AthenaApiError,
  AthenaClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, resolveSameOrigin } from "../src/url";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://athena.us-east-1.amazonaws.com";
const TARGET = "/#X-Amz-Target=AmazonAthena.";

describe("AthenaClient", () => {
  test("defaults to the us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl(`${TARGET}GetSession`)).toBe(`${BASE}${TARGET}GetSession`);
    expect(new AthenaClient({ region: "eu-west-1" }).buildUrl("/x")).toBe(
      "https://athena.eu-west-1.amazonaws.com/x"
    );
  });

  test("getQueryExecution POSTs JSON with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ QueryExecution: { QueryExecutionId: "abc", StatementType: "DML" } })
    );
    const client = new AthenaClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.getQueryExecution({ QueryExecutionId: "abc" });

    const exec = (res as { QueryExecution?: { QueryExecutionId?: string } }).QueryExecution;
    expect(exec?.QueryExecutionId).toBe("abc");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}${TARGET}GetQueryExecution`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(call.headers.get("X-Amz-Target")).toBe("AmazonAthena.GetQueryExecution");
    expect((JSON.parse(call.body ?? "{}") as JsonObject).QueryExecutionId).toBe("abc");
  });

  test("getQueryResults puts pagination parameters in the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ ResultSet: { Rows: [] }, NextToken: "t2" }));
    const client = new AthenaClient({ fetch });

    const res = await client.getQueryResults({
      QueryExecutionId: "q1",
      MaxResults: 5,
      NextToken: "t1",
    });

    expect((res as { NextToken?: string }).NextToken).toBe("t2");
    const url = new URL(callAt(calls, 0).url);
    expect(url.origin).toBe(BASE);
    expect(url.searchParams.get("MaxResults")).toBe("5");
    expect(url.searchParams.get("NextToken")).toBe("t1");
    expect(url.hash).toBe("#X-Amz-Target=AmazonAthena.GetQueryResults");
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/p", { a: undefined })).toBe("/p");
    expect(appendQuery("/p", { a: "1" })).toBe("/p?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ SessionId: "s1", State: "IDLE" });
    });
    const client = new AthenaClient({ fetch, maxRetries: 2 });

    const res = await client.getSession({ SessionId: "s1" });

    expect((res as { State?: string }).State).toBe("IDLE");
    expect(calls).toHaveLength(2);
  });

  test("throws AthenaApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new AthenaClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteNamedQuery({ NamedQueryId: "n1" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(AthenaApiError);
    const apiError = caught as AthenaApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new AthenaClient({ fetch, maxRetries: 1 });

    await expect(client.startQueryExecution({ QueryString: "select 1" })).rejects.toBeInstanceOf(
      AthenaApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new AthenaClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listWorkGroups({})).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/x")).toBe(`${BASE}/x`);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.hash).toBe(`#X-Amz-Target=AmazonAthena.${endpoint.operationId}`);
      const method = `${endpoint.operationId.charAt(0).toLowerCase()}${endpoint.operationId.slice(1)}`;
      expect(typeof (client as unknown as Record<string, unknown>)[method]).toBe("function");
    }
  });

  test("invoke dispatches through an endpoint descriptor", async () => {
    const { fetch, calls } = mockFetch(() => json({ WorkGroups: [] }));
    const client = new AthenaClient({ fetch });
    const endpoint = SDK_ENDPOINTS.find((e) => e.operationId === "ListWorkGroups");
    expect(endpoint).toBeDefined();

    await client.invoke(endpoint ?? { method: "POST", path: "", operationId: "ListWorkGroups" });

    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe("AmazonAthena.ListWorkGroups");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares unique POST operations covering the whole Athena surface", () => {
    expect(SDK_ENDPOINTS).toHaveLength(68);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(68);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path).toBe(`${TARGET}${endpoint.operationId}`);
    }
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("listTools exposes name, description and input schema", () => {
    const listed = listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    expect(findTool("GetSession")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetSession")?.inputSchema.safeParse({ SessionId: "s1" }).success).toBe(true);
    expect(findTool("GetSession")?.inputSchema.safeParse({ SessionId: "" }).success).toBe(false);
    expect(findTool("GetQueryResults")?.inputSchema.safeParse({ MaxResults: 5000 }).success).toBe(
      false
    );
    expect(
      findTool("CreateDataCatalog")?.inputSchema.safeParse({ Name: "c", Type: "NOPE" }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ WorkGroup: { Name: "primary", State: "ENABLED" } })
    );
    const client = new AthenaClient({ fetch });

    const res = await callTool("GetWorkGroup", { WorkGroup: "primary" }, client);

    expect((res as { WorkGroup?: { Name?: string } }).WorkGroup?.Name).toBe("primary");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}${TARGET}GetWorkGroup`);
    expect(call.headers.get("X-Amz-Target")).toBe("AmazonAthena.GetWorkGroup");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AthenaClient({ fetch });

    await expect(callTool("GetQueryExecution", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
