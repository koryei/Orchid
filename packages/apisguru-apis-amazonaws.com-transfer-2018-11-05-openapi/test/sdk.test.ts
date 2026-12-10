import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  CONTENT_TYPE,
  DEFAULT_BASE_URL,
  OPERATIONS,
  SDK_ENDPOINTS,
  TransferApiError,
  TransferClient,
  appendQuery,
  createClient,
  resolveSameOrigin,
  targetOf,
  targetPath,
} from "../src/client";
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
    headers: { "Content-Type": CONTENT_TYPE },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://transfer.us-east-1.amazonaws.com";
const SERVER_ID = "s-01234567890abcdef";
const SPEC_PATH = `${import.meta.dir}/../../../specs/valid/apisguru-apis-amazonaws.com-transfer-2018-11-05-openapi.json`;
const HTTP_METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];

function specEndpoints(): Array<{ method: string; path: string }> {
  const doc = JSON.parse(readFileSync(SPEC_PATH, "utf8")) as {
    paths: Record<string, Record<string, unknown>>;
  };
  const endpoints: Array<{ method: string; path: string }> = [];
  for (const [path, ops] of Object.entries(doc.paths)) {
    for (const method of Object.keys(ops)) {
      if (HTTP_METHODS.includes(method)) {
        endpoints.push({ method: method.toUpperCase(), path });
      }
    }
  }
  return endpoints;
}

describe("TransferClient", () => {
  test("defaults to the documented base URL and accepts region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/x")).toBe(`${BASE}/x`);
    expect(new TransferClient({ region: "eu-west-1" }).buildUrl("/x")).toBe(
      "https://transfer.eu-west-1.amazonaws.com/x"
    );
    expect(new TransferClient({ baseUrl: "https://example.test/" }).buildUrl("/x")).toBe(
      "https://example.test/x"
    );
  });

  test("describeServer POSTs a JSON document with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() => json({ Server: { ServerId: SERVER_ID } }));
    const client = new TransferClient({ fetch, headers: { Authorization: "AWS4-HMAC-SHA256" } });

    const res = await client.describeServer({ ServerId: SERVER_ID });

    expect(res).toEqual({ Server: { ServerId: SERVER_ID } });
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("TransferService.DescribeServer");
    expect(call.headers.get("Content-Type")).toBe(CONTENT_TYPE);
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256");
    expect(call.body).toBe(JSON.stringify({ ServerId: SERVER_ID }));
  });

  test("createServer sends an empty document when no input is given", async () => {
    const { fetch, calls } = mockFetch(() => json({ ServerId: SERVER_ID }));
    const client = new TransferClient({ fetch });

    await client.createServer();

    expect(callAt(calls, 0).body).toBe("{}");
    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe("TransferService.CreateServer");
  });

  test("listServers moves MaxResults and NextToken into the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ Servers: [] }));
    const client = new TransferClient({ fetch });

    await client.listServers({ MaxResults: "10", NextToken: "tok-1" });

    const url = new URL(callAt(calls, 0).url);
    expect(`${url.origin}${url.pathname}`).toBe(`${BASE}/`);
    expect(url.searchParams.get("MaxResults")).toBe("10");
    expect(url.searchParams.get("NextToken")).toBe("tok-1");
    expect(JSON.parse(callAt(calls, 0).body ?? "{}")).toEqual({});
  });

  test("deleteServer returns an empty object for a bodyless 200 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new TransferClient({ fetch });

    expect(await client.deleteServer({ ServerId: SERVER_ID })).toEqual({});
    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe("TransferService.DeleteServer");
  });

  test("retries a 503 response and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ Server: { ServerId: SERVER_ID } });
    });
    const client = new TransferClient({ fetch, maxRetries: 2 });

    const res = await client.describeServer({ ServerId: SERVER_ID });

    expect(res).toEqual({ Server: { ServerId: SERVER_ID } });
    expect(calls).toHaveLength(2);
  });

  test("throws TransferApiError carrying the body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "InvalidRequestException", Message: "bad input" }, 400)
    );
    const client = new TransferClient({ fetch });

    let caught: unknown;
    try {
      await client.describeServer({ ServerId: SERVER_ID });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(TransferApiError);
    const apiError = caught as TransferApiError;
    expect(apiError.status).toBe(400);
    expect(String(apiError.body)).toContain("InvalidRequestException");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new TransferClient({ fetch, maxRetries: 1 });

    await expect(client.describeServer({ ServerId: SERVER_ID })).rejects.toBeInstanceOf(
      TransferApiError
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
    const client = new TransferClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.describeServer({ ServerId: SERVER_ID })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new TransferClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.listServers()).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/x")).toBe(`${BASE}/x`);
  });

  test("appendQuery keeps the fragment and skips empty values", () => {
    expect(appendQuery("/x", { a: undefined })).toBe("/x");
    expect(appendQuery("/x", { a: 1, b: ["p", "q"] })).toBe("/x?a=1&b=p&b=q");
    expect(appendQuery("/x#frag", { a: "1" })).toBe("/x?a=1#frag");
    expect(appendQuery("/x?a=1#frag", { b: "2" })).toBe("/x?a=1&b=2#frag");
  });

  test("targetPath and targetOf round-trip the operation identifier", () => {
    expect(targetPath("ListServers")).toBe("/#X-Amz-Target=TransferService.ListServers");
    expect(targetOf(targetPath("ListServers"))).toBe("TransferService.ListServers");
    expect(targetOf("/plain")).toBeUndefined();
  });
});

describe("SDK_ENDPOINTS", () => {
  test("covers 100% of the OpenAPI (method, path) pairs", () => {
    const endpoints = specEndpoints();
    expect(endpoints.length).toBeGreaterThan(0);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const ep of endpoints) {
      expect(sdkKeys.has(`${ep.method} ${ep.path}`)).toBe(true);
    }
    expect(SDK_ENDPOINTS).toHaveLength(endpoints.length);
  });

  test("declares one unique operation per endpoint", () => {
    const ids = new Set(SDK_ENDPOINTS.map((e) => e.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    expect(ids.size).toBe(Object.keys(OPERATIONS).length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=TransferService.")).toBe(true);
      expect(targetOf(endpoint.path)).toBe(`TransferService.${endpoint.operationId}`);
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

  test("input schemas enforce required members", () => {
    expect(findTool("DescribeServer")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("DescribeServer")?.inputSchema.safeParse({ ServerId: SERVER_ID }).success).toBe(
      true
    );
    expect(findTool("DescribeServer")?.inputSchema.safeParse({ ServerId: "" }).success).toBe(false);
    expect(findTool("CreateWorkflow")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("CreateWorkflow")?.inputSchema.safeParse({ Steps: [{ Type: "DELETE" }] }).success
    ).toBe(true);
    expect(findTool("ListServers")?.inputSchema.safeParse({}).success).toBe(true);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ Servers: [], NextToken: "t" }));
    const client = new TransferClient({ fetch });

    const res = await callTool("ListServers", { MaxResults: "5" }, client);

    expect(res).toEqual({ Servers: [], NextToken: "t" });
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/?MaxResults=5`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("TransferService.ListServers");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new TransferClient({ fetch });

    await expect(callTool("DescribeServer", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
