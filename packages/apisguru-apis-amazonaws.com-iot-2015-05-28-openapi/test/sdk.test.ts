import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  IotApiError,
  IotClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";
import { OPERATION_ROWS, findOperation, pathParamNames } from "../src/operations";
import { OPERATION_META } from "../src/params";
import { appendQuery, expandPath, resolveSameOrigin } from "../src/url";
import { methodCounts, operationsByArea } from "../src/_gen";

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
  if (call === undefined) throw new Error(`no recorded call at index ${index}`);
  return call;
}

const BASE = "https://iot.us-east-1.amazonaws.com";

describe("IotClient", () => {
  test("defaults to us-east-1 and honours region and base URL overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/things/t-1")).toBe(`${BASE}/things/t-1`);
    expect(new IotClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://iot.eu-west-1.amazonaws.com/"
    );
    expect(new IotClient({ baseUrl: "https://example.test/" }).buildUrl("/a")).toBe(
      "https://example.test/a"
    );
  });

  test("dispatches DescribeThing as GET with path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ thingName: "device-1", thingId: "id-1" }));
    const client = new IotClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.call<{ thingName?: string }>("DescribeThing", {
      path: { thingName: "device-1" },
    });

    expect(res.thingName).toBe("device-1");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/things/device-1`);
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(call.body).toBeUndefined();
  });

  test("sends JSON bodies and query strings for mutating operations", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new IotClient({ fetch });

    await client.call("DeleteJob", {
      path: { jobId: "job-1" },
      query: { force: true, namespaceId: undefined },
    });
    await client.call("AttachPolicy", {
      path: { policyName: "pol-1" },
      body: { target: "arn:aws:iot:us-east-1:1:cert/c1" },
    });

    const deleteCall = callAt(calls, 0);
    expect(deleteCall.method).toBe("DELETE");
    expect(deleteCall.url).toBe(`${BASE}/jobs/job-1?force=true`);
    expect(deleteCall.body).toBeUndefined();

    const putCall = callAt(calls, 1);
    expect(putCall.method).toBe("PUT");
    expect(putCall.url).toBe(`${BASE}/target-policies/pol-1`);
    expect(putCall.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(putCall.body ?? "{}")).toEqual({
      target: "arn:aws:iot:us-east-1:1:cert/c1",
    });
  });

  test("passes header parameters declared by an operation", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new IotClient({ fetch });

    await client.call("AttachThingPrincipal", {
      path: { thingName: "device-1" },
      headers: { "x-amzn-principal": "arn:aws:iot:us-east-1:1:cert/c1" },
    });

    expect(callAt(calls, 0).headers.get("x-amzn-principal")).toBe(
      "arn:aws:iot:us-east-1:1:cert/c1"
    );
  });

  test("retries a 429 honouring Retry-After, then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      return attempt === 1
        ? new Response("slow down", { status: 429, headers: { "Retry-After": "0" } })
        : json({ endpoint: "x" });
    });
    const client = new IotClient({ fetch, maxRetries: 2 });

    const res = await client.call<{ endpoint?: string }>("DescribeEndpoint");

    expect(res.endpoint).toBe("x");
    expect(calls).toHaveLength(2);
  });

  test("throws IotApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));
    const client = new IotClient({ fetch });

    let caught: unknown;
    try {
      await client.call("ListThings");
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(IotApiError);
    const apiError = caught as IotApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.operationId).toBe("ListThings");
    expect((apiError.body as JsonObject).message).toBe("bad request");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new IotClient({ fetch, maxRetries: 1 });

    await expect(client.call("ListJobs")).rejects.toBeInstanceOf(IotApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new IotClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.call("GetLoggingOptions")).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new IotClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.call("GetV2LoggingOptions")).rejects.toThrow();
  });

  test("rejects unknown operation ids", async () => {
    const client = createClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.call("NoSuchOperation")).rejects.toThrow(/Unknown operation/);
  });
});

describe("url helpers", () => {
  test("expandPath encodes values and rejects traversal", () => {
    expect(expandPath("/things/{thingName}", { thingName: "a b" })).toBe("/things/a%20b");
    expect(() => expandPath("/things/{thingName}", {})).toThrow(/Missing path parameter/);
    expect(() => expandPath("/things/{thingName}", { thingName: ".." })).toThrow(
      /Invalid path parameter/
    );
    expect(() => expandPath("/things/{thingName}", { thingName: "a/b" })).toThrow(
      /Invalid path parameter/
    );
  });

  test("appendQuery drops empty values and preserves fragments", () => {
    expect(appendQuery("/things/t", { a: undefined })).toBe("/things/t");
    expect(appendQuery("/things/t", { a: false })).toBe("/things/t?a=false");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/things/t-1")).toBe(`${BASE}/things/t-1`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });

  test("pathParamNames extracts unique placeholders", () => {
    expect(pathParamNames("/things/{thingName}/jobs/{jobId}")).toEqual(["thingName", "jobId"]);
    expect(pathParamNames("/indices")).toEqual([]);
  });
});

describe("endpoint surface", () => {
  test("declares 250 unique operations with method and path", () => {
    expect(SDK_ENDPOINTS).toHaveLength(250);
    expect(OPERATION_ROWS).toHaveLength(250);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(250);
    expect(keys.has("GET /things/{thingName}")).toBe(true);
    expect(keys.has("PUT /target-policies/{policyName}")).toBe(true);
    expect(findOperation("DescribeThing")?.[2]).toBe("/things/{thingName}");
    expect(findOperation("Missing")).toBeUndefined();
  });

  test("every endpoint template has metadata and dispatchable path params", () => {
    expect(OPERATION_META).toHaveLength(250);
    const metaIds = new Set(OPERATION_META.map((m) => m.id));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(metaIds.has(endpoint.operationId)).toBe(true);
      const values: Record<string, string> = {};
      for (const name of pathParamNames(endpoint.path)) values[name] = "value-1";
      const filled = expandPath(endpoint.path.split("#")[0] ?? endpoint.path, values);
      expect(filled.includes("{")).toBe(false);
    }
  });

  test("derived indexes cover every operation exactly once", () => {
    const counts = methodCounts();
    const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
    expect(total).toBe(250);
    expect(counts.GET).toBeGreaterThan(0);
    expect(counts.DELETE).toBeGreaterThan(0);
    let grouped = 0;
    for (const rows of operationsByArea().values()) grouped += rows.length;
    expect(grouped).toBe(250);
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

  test("input schemas enforce required path params and reject unknown keys", () => {
    const describeThing = findTool("DescribeThing");
    expect(describeThing?.inputSchema.safeParse({ path: {} }).success).toBe(false);
    expect(describeThing?.inputSchema.safeParse({ path: { thingName: "t-1" } }).success).toBe(true);
    expect(describeThing?.inputSchema.safeParse({ path: { thingName: 1 } }).success).toBe(false);
    expect(
      describeThing?.inputSchema.safeParse({ path: { thingName: "t-1" }, bogus: true }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ thingName: "device-1" }));
    const client = new IotClient({ fetch });

    const res = await callTool("DescribeThing", { path: { thingName: "device-1" } }, client);

    expect((res as JsonObject).thingName).toBe("device-1");
    expect(callAt(calls, 0).url).toBe(`${BASE}/things/device-1`);
    expect(callAt(calls, 0).method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new IotClient({ fetch });

    await expect(callTool("DescribeThing", { path: {} }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
