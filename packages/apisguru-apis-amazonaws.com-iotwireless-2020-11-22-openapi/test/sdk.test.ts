import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  IotWirelessApiError,
  IotWirelessClient,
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

const BASE = "https://api.iotwireless.us-east-1.amazonaws.com";

describe("IotWirelessClient", () => {
  test("defaults to us-east-1 and honours region and base URL overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/destinations")).toBe(`${BASE}/destinations`);
    expect(new IotWirelessClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://api.iotwireless.eu-west-1.amazonaws.com/"
    );
    expect(new IotWirelessClient({ baseUrl: "https://example.test/" }).buildUrl("/a")).toBe(
      "https://example.test/a"
    );
  });

  test("dispatches GetDestination as GET with path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ Name: "dest-1", Arn: "arn:1" }));
    const client = new IotWirelessClient({
      fetch,
      headers: { "X-Amz-Security-Token": "session" },
    });

    const res = await client.call<{ Name?: string }>("GetDestination", {
      path: { Name: "dest-1" },
    });

    expect(res.Name).toBe("dest-1");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/destinations/dest-1`);
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(call.body).toBeUndefined();
  });

  test("sends JSON bodies and query strings for mutating operations", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new IotWirelessClient({ fetch });

    await client.call("DeleteQueuedMessages", {
      path: { Id: "dev-1" },
      query: { messageId: "*", WirelessDeviceType: "LoRaWAN" },
    });
    await client.call("CreateDestination", {
      body: {
        Name: "dest-1",
        ExpressionType: "RuleName",
        Expression: "rule-1",
        RoleArn: "arn:aws:iam::1:role/r",
      },
    });

    const deleteCall = callAt(calls, 0);
    expect(deleteCall.method).toBe("DELETE");
    expect(deleteCall.url).toBe(
      `${BASE}/wireless-devices/dev-1/data?messageId=*&WirelessDeviceType=LoRaWAN`
    );
    expect(deleteCall.body).toBeUndefined();

    const postCall = callAt(calls, 1);
    expect(postCall.method).toBe("POST");
    expect(postCall.url).toBe(`${BASE}/destinations`);
    expect(postCall.headers.get("Content-Type")).toBe("application/json");
    expect((JSON.parse(postCall.body ?? "{}") as JsonObject).Name).toBe("dest-1");
  });

  test("passes header parameters declared by an operation", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new IotWirelessClient({ fetch });

    await client.call("ListWirelessDevices", {
      headers: { "x-amzn-request-id": "req-1" },
      query: { maxResults: 5 },
    });

    expect(callAt(calls, 0).headers.get("x-amzn-request-id")).toBe("req-1");
    expect(callAt(calls, 0).url).toBe(`${BASE}/wireless-devices?maxResults=5`);
  });

  test("retries a 429 honouring Retry-After, then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      return attempt === 1
        ? new Response("slow down", { status: 429, headers: { "Retry-After": "0" } })
        : json({ ServiceEndpoint: "x" });
    });
    const client = new IotWirelessClient({ fetch, maxRetries: 2 });

    const res = await client.call<{ ServiceEndpoint?: string }>("GetServiceEndpoint");

    expect(res.ServiceEndpoint).toBe("x");
    expect(calls).toHaveLength(2);
  });

  test("throws IotWirelessApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));
    const client = new IotWirelessClient({ fetch });

    let caught: unknown;
    try {
      await client.call("ListDestinations");
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(IotWirelessApiError);
    const apiError = caught as IotWirelessApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.operationId).toBe("ListDestinations");
    expect((apiError.body as JsonObject).message).toBe("bad request");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new IotWirelessClient({ fetch, maxRetries: 1 });

    await expect(client.call("ListFuotaTasks")).rejects.toBeInstanceOf(IotWirelessApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new IotWirelessClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.call("GetLogLevelsByResourceTypes")).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new IotWirelessClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.call("GetEventConfigurationByResourceTypes")).rejects.toThrow();
  });

  test("rejects unknown operation ids", async () => {
    const client = createClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.call("NoSuchOperation")).rejects.toThrow(/Unknown operation/);
  });
});

describe("url helpers", () => {
  test("expandPath encodes values and rejects traversal", () => {
    expect(expandPath("/destinations/{Name}", { Name: "a b" })).toBe("/destinations/a%20b");
    expect(() => expandPath("/destinations/{Name}", {})).toThrow(/Missing path parameter/);
    expect(() => expandPath("/destinations/{Name}", { Name: ".." })).toThrow(
      /Invalid path parameter/
    );
    expect(() => expandPath("/destinations/{Name}", { Name: "a/b" })).toThrow(
      /Invalid path parameter/
    );
  });

  test("appendQuery drops empty values and preserves fragments", () => {
    expect(appendQuery("/destinations", { a: undefined })).toBe("/destinations");
    expect(appendQuery("/destinations", { a: false })).toBe("/destinations?a=false");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/destinations")).toBe(`${BASE}/destinations`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });

  test("pathParamNames extracts unique placeholders", () => {
    expect(pathParamNames("/fuota-tasks/{Id}/multicast-groups/{MulticastGroupId}")).toEqual([
      "Id",
      "MulticastGroupId",
    ]);
    expect(pathParamNames("/destinations")).toEqual([]);
  });
});

describe("endpoint surface", () => {
  test("declares every OpenAPI operation with method and path", () => {
    expect(SDK_ENDPOINTS).toHaveLength(OPERATION_ROWS.length);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(OPERATION_ROWS.length);
    expect(keys.has("GET /destinations/{Name}")).toBe(true);
    expect(keys.has("POST /wireless-devices")).toBe(true);
    expect(keys.has("PUT /multicast-groups/{Id}/session")).toBe(true);
    expect(findOperation("GetDestination")?.[2]).toBe("/destinations/{Name}");
    expect(findOperation("Missing")).toBeUndefined();
  });

  test("every endpoint template has metadata and dispatchable path params", () => {
    expect(OPERATION_META).toHaveLength(OPERATION_ROWS.length);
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
    expect(total).toBe(OPERATION_ROWS.length);
    expect(counts.GET).toBeGreaterThan(0);
    expect(counts.DELETE).toBeGreaterThan(0);
    expect(counts.PATCH).toBeGreaterThan(0);
    let grouped = 0;
    for (const rows of operationsByArea().values()) grouped += rows.length;
    expect(grouped).toBe(OPERATION_ROWS.length);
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
    const getDestination = findTool("GetDestination");
    expect(getDestination?.inputSchema.safeParse({ path: {} }).success).toBe(false);
    expect(getDestination?.inputSchema.safeParse({ path: { Name: "d-1" } }).success).toBe(true);
    expect(getDestination?.inputSchema.safeParse({ path: { Name: 1 } }).success).toBe(false);
    expect(
      getDestination?.inputSchema.safeParse({ path: { Name: "d-1" }, bogus: true }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ Name: "dest-1" }));
    const client = new IotWirelessClient({ fetch });

    const res = await callTool("GetDestination", { path: { Name: "dest-1" } }, client);

    expect((res as JsonObject).Name).toBe("dest-1");
    expect(callAt(calls, 0).url).toBe(`${BASE}/destinations/dest-1`);
    expect(callAt(calls, 0).method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new IotWirelessClient({ fetch });

    await expect(callTool("GetDestination", { path: {} }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
