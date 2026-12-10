import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { ApiError, BatchServiceClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp.js";

const SPEC_PATH = path.join(import.meta.dir, "..", "..", "..", "specs", "valid", "apisguru-apis-windows.net-batch-batchservice-2018-03-01.6.1-swagger.json");

interface SpecEndpoint {
  method: string;
  path: string;
}

function specEndpoints(): SpecEndpoint[] {
  const doc = JSON.parse(fs.readFileSync(SPEC_PATH, "utf8")) as { paths: Record<string, Record<string, unknown>> };
  const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
  const out: SpecEndpoint[] = [];
  for (const [p, ops] of Object.entries(doc.paths)) {
    for (const m of methods) {
      if (ops[m]) out.push({ method: m.toUpperCase(), path: p });
    }
  }
  return out;
}

interface Captured {
  url: URL;
  init: RequestInit;
}

function makeFetch(status: number, payload: unknown, captured: Captured[], responseHeaders: Record<string, string> = {}): typeof fetch {
  const fn = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    captured.push({ url: new URL(String(input)), init: init ?? {} });
    const body = payload === undefined ? null : JSON.stringify(payload);
    return new Response(body, { status, headers: { "Content-Type": "application/json", ...responseHeaders } });
  };
  return fn as typeof fetch;
}

function newClient(fetchImpl: typeof fetch): BatchServiceClient {
  return createClient({ baseUrl: "https://acct.batch.azure.test/", apiVersion: "2018-03-01.6.1", fetch: fetchImpl });
}

describe("BatchServiceClient", () => {
  test("builds URL with path and query parameters and parses JSON", async () => {
    const captured: Captured[] = [];
    const client = newClient(makeFetch(200, { value: [{ id: "app1" }] }, captured));
    const res = await client.applicationGet("app 1", { query: { timeout: 30 } });
    expect(res.status).toBe(200);
    expect(res.data).toEqual({ value: [{ id: "app1" }] });
    expect(captured[0]?.url.pathname).toBe("/applications/app%201");
    expect(captured[0]?.url.searchParams.get("timeout")).toBe("30");
    expect(captured[0]?.url.searchParams.get("api-version")).toBe("2018-03-01.6.1");
    expect(captured[0]?.init.method).toBe("GET");
  });

  test("serializes JSON bodies with the OData minimal metadata content type", async () => {
    const captured: Captured[] = [];
    const client = newClient(makeFetch(201, undefined, captured));
    await client.jobAdd({ body: { id: "job1", poolInfo: { poolId: "pool1" } } });
    expect(captured[0]?.init.method).toBe("POST");
    expect(captured[0]?.init.body).toBe(JSON.stringify({ id: "job1", poolInfo: { poolId: "pool1" } }));
    const headers = new Headers(captured[0]?.init.headers);
    expect(headers.get("content-type")).toBe("application/json; odata=minimalmetadata");
  });

  test("throws ApiError carrying the service message and request id", async () => {
    const captured: Captured[] = [];
    const client = newClient(makeFetch(409, { code: "JobExists", message: "The job already exists" }, captured, { "request-id": "req-42" }));
    const error = await client.jobGet("job1").then(
      () => undefined,
      (err: unknown) => err
    );
    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(409);
    expect(apiError.requestId).toBe("req-42");
    expect(apiError.message).toContain("The job already exists");
  });

  test("sends credentials as bearer or basic authorization headers", async () => {
    const captured: Captured[] = [];
    const bearer = new BatchServiceClient({
      baseUrl: "https://acct.batch.azure.test",
      credential: { bearerToken: "token-1" },
      fetch: makeFetch(200, {}, captured),
    });
    await bearer.poolList();
    expect(new Headers(captured[0]?.init.headers).get("authorization")).toBe("Bearer token-1");

    const basic = new BatchServiceClient({
      baseUrl: "https://acct.batch.azure.test",
      credential: { key: "secret-key" },
      fetch: makeFetch(200, {}, captured),
    });
    await basic.poolList();
    expect(new Headers(captured[1]?.init.headers).get("authorization")).toBe(`Basic ${btoa(":secret-key")}`);
  });

  test("forwards abort signals and custom headers, keeping slashes in file paths", async () => {
    const captured: Captured[] = [];
    const controller = new AbortController();
    const client = newClient(makeFetch(200, { content: "ok" }, captured));
    await client.fileGetFromTask("job1", "task1", "wd/sub/file.txt", {
      signal: controller.signal,
      headers: { "ocp-range": "bytes=0-99" },
    });
    expect(captured[0]?.init.signal).toBe(controller.signal);
    expect(new Headers(captured[0]?.init.headers).get("ocp-range")).toBe("bytes=0-99");
    expect(captured[0]?.url.pathname).toBe("/jobs/job1/tasks/task1/files/wd/sub/file.txt");
  });

  test("HEAD requests return status and headers without a body", async () => {
    const captured: Captured[] = [];
    const client = newClient(
      makeFetch(200, undefined, captured, { ETag: "etag-1", "Last-Modified": "Fri, 17 Feb 2017 00:00:00 GMT" })
    );
    const res = await client.poolExists("pool1");
    expect(captured[0]?.init.method).toBe("HEAD");
    expect(res.status).toBe(200);
    expect(res.headers.get("etag")).toBe("etag-1");
    expect(res.data).toBeUndefined();
  });

  test("missing path parameters are reported before any request is sent", async () => {
    const captured: Captured[] = [];
    const client = newClient(makeFetch(200, {}, captured));
    const error = await client.request("GET", "/jobs/{jobId}/tasks/{taskId}").then(
      () => undefined,
      (err: unknown) => err
    );
    expect(error).toBeInstanceOf(Error);
    expect(String(error)).toContain("Missing path parameter: jobId");
    expect(captured.length).toBe(0);
  });
});

describe("OpenAPI parity", () => {
  test("SDK_ENDPOINTS covers 100% of spec operations", () => {
    const expected = specEndpoints();
    expect(expected.length).toBe(77);
    const actual = new Set(SDK_ENDPOINTS.map((e) => `${e.method.toUpperCase()} ${e.path}`));
    const missing = expected.filter((e) => !actual.has(`${e.method} ${e.path}`));
    expect(missing).toEqual([]);
    expect(SDK_ENDPOINTS.length).toBe(expected.length);
  });

  test("MCP_TOOLS covers 100% of spec operations with Zod schemas and handlers", () => {
    const expected = specEndpoints();
    const actual = new Set(MCP_TOOLS.map((t) => `${t.method.toUpperCase()} ${t.path}`));
    const missing = expected.filter((e) => !actual.has(`${e.method} ${e.path}`));
    expect(missing).toEqual([]);
    expect(MCP_TOOLS.length).toBe(expected.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      const pathParamCount = (tool.path.match(/\{[^}]+\}/g) ?? []).length;
      expect(tool.inputSchema.safeParse({}).success).toBe(pathParamCount === 0);
      expect(typeof tool.handler).toBe("function");
    }
  });
});

describe("MCP tools", () => {
  test("handler executes the underlying SDK request", async () => {
    const captured: Captured[] = [];
    const client = newClient(makeFetch(200, { id: "job1", state: "active" }, captured));
    const res = await callTool("job_get", { jobId: "job1", query: { $select: "id,state" } }, { client });
    expect(res.data).toEqual({ id: "job1", state: "active" });
    expect(captured[0]?.url.pathname).toBe("/jobs/job1");
    expect(captured[0]?.url.searchParams.get("$select")).toBe("id,state");
  });

  test("handler posts bodies for operations that accept them", async () => {
    const captured: Captured[] = [];
    const client = newClient(makeFetch(201, undefined, captured));
    await callTool("pool_add", { body: { id: "pool1", vmSize: "small" } }, { client });
    expect(captured[0]?.init.method).toBe("POST");
    expect(captured[0]?.init.body).toBe(JSON.stringify({ id: "pool1", vmSize: "small" }));
  });

  test("inputSchema rejects missing required path parameters", async () => {
    const captured: Captured[] = [];
    const client = newClient(makeFetch(200, {}, captured));
    const tool = findTool("task_terminate");
    expect(tool).toBeDefined();
    const parsed = tool?.inputSchema.safeParse({ jobId: "job1" });
    expect(parsed?.success).toBe(false);
    expect(captured.length).toBe(0);
  });

  test("unknown tool names are rejected", async () => {
    const client = newClient(makeFetch(200, {}, []));
    const error = await callTool("does_not_exist", {}, { client }).then(
      () => undefined,
      (err: unknown) => err
    );
    expect(error).toBeInstanceOf(Error);
    expect(String(error)).toContain("Unknown MCP tool");
  });
});
