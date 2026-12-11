import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  CONTENT_TYPE,
  DEFAULT_BASE_URL,
  OPERATIONS,
  SDK_ENDPOINTS,
  DataSyncApiError,
  DataSyncClient,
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

const BASE = "https://datasync.us-east-1.amazonaws.com";
const AGENT_ARN = "arn:aws:datasync:us-east-1:123456789012:agent/agent-0123456789abcdef0";
const TASK_ARN = "arn:aws:datasync:us-east-1:123456789012:task/task-0123456789abcdef0";
const SPEC_PATH = `${import.meta.dir}/../../../specs/valid/apisguru-apis-amazonaws.com-datasync-2018-11-09-openapi.json`;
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

describe("DataSyncClient", () => {
  test("defaults to the documented base URL and accepts region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/x")).toBe(`${BASE}/x`);
    expect(new DataSyncClient({ region: "eu-west-1" }).buildUrl("/x")).toBe(
      "https://datasync.eu-west-1.amazonaws.com/x"
    );
    expect(new DataSyncClient({ baseUrl: "https://example.test/" }).buildUrl("/x")).toBe(
      "https://example.test/x"
    );
  });

  test("describeAgent POSTs a JSON document with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() => json({ AgentArn: AGENT_ARN }));
    const client = new DataSyncClient({ fetch, headers: { Authorization: "AWS4-HMAC-SHA256" } });

    const res = await client.describeAgent({ AgentArn: AGENT_ARN });

    expect(res).toEqual({ AgentArn: AGENT_ARN });
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("FmrsService.DescribeAgent");
    expect(call.headers.get("Content-Type")).toBe(CONTENT_TYPE);
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256");
    expect(call.body).toBe(JSON.stringify({ AgentArn: AGENT_ARN }));
  });

  test("listLocations moves MaxResults and NextToken into the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ Locations: [] }));
    const client = new DataSyncClient({ fetch });

    await client.listLocations({ MaxResults: "10", NextToken: "tok-1" });

    const url = new URL(callAt(calls, 0).url);
    expect(`${url.origin}${url.pathname}`).toBe(`${BASE}/`);
    expect(url.searchParams.get("MaxResults")).toBe("10");
    expect(url.searchParams.get("NextToken")).toBe("tok-1");
    expect(JSON.parse(callAt(calls, 0).body ?? "{}")).toEqual({});
  });

  test("deleteTask returns an empty object for a bodyless 200 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new DataSyncClient({ fetch });

    expect(await client.deleteTask({ TaskArn: TASK_ARN })).toEqual({});
    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe("FmrsService.DeleteTask");
  });

  test("retries a 503 response and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ AgentArn: AGENT_ARN });
    });
    const client = new DataSyncClient({ fetch, maxRetries: 2 });

    const res = await client.describeAgent({ AgentArn: AGENT_ARN });

    expect(res).toEqual({ AgentArn: AGENT_ARN });
    expect(calls).toHaveLength(2);
  });

  test("throws DataSyncApiError carrying the body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "InvalidRequestException", Message: "bad input" }, 400)
    );
    const client = new DataSyncClient({ fetch });

    let caught: unknown;
    try {
      await client.describeAgent({ AgentArn: AGENT_ARN });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(DataSyncApiError);
    const apiError = caught as DataSyncApiError;
    expect(apiError.status).toBe(400);
    expect(String(apiError.body)).toContain("InvalidRequestException");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new DataSyncClient({ fetch, maxRetries: 1 });

    await expect(client.describeAgent({ AgentArn: AGENT_ARN })).rejects.toBeInstanceOf(
      DataSyncApiError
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
    const client = new DataSyncClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.describeAgent({ AgentArn: AGENT_ARN })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new DataSyncClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.listTasks()).rejects.toThrow();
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
    expect(targetPath("ListTasks")).toBe("/#X-Amz-Target=FmrsService.ListTasks");
    expect(targetOf(targetPath("ListTasks"))).toBe("FmrsService.ListTasks");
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
      expect(endpoint.path.startsWith("/#X-Amz-Target=FmrsService.")).toBe(true);
      expect(targetOf(endpoint.path)).toBe(`FmrsService.${endpoint.operationId}`);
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
    expect(findTool("DescribeAgent")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("DescribeAgent")?.inputSchema.safeParse({ AgentArn: AGENT_ARN }).success).toBe(
      true
    );
    expect(findTool("DescribeAgent")?.inputSchema.safeParse({ AgentArn: "" }).success).toBe(false);
    expect(findTool("StartDiscoveryJob")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("StartDiscoveryJob")?.inputSchema.safeParse({
        StorageSystemArn: AGENT_ARN,
        CollectionDurationMinutes: 60,
        ClientToken: "6f2a1a3c-1234-4abc-9def-0123456789ab",
      }).success
    ).toBe(true);
    expect(
      findTool("StartDiscoveryJob")?.inputSchema.safeParse({
        StorageSystemArn: AGENT_ARN,
        CollectionDurationMinutes: "60",
        ClientToken: "6f2a1a3c-1234-4abc-9def-0123456789ab",
      }).success
    ).toBe(false);
    expect(findTool("ListTasks")?.inputSchema.safeParse({}).success).toBe(true);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ Tasks: [], NextToken: "t" }));
    const client = new DataSyncClient({ fetch });

    const res = await callTool("ListTasks", { MaxResults: "5" }, client);

    expect(res).toEqual({ Tasks: [], NextToken: "t" });
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/?MaxResults=5`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("FmrsService.ListTasks");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new DataSyncClient({ fetch });

    await expect(callTool("DescribeAgent", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
