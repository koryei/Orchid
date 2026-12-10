import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  RumApiError,
  RumClient,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, encodePathParam, fillPath, resolveSameOrigin, splitTemplate } from "../src/url";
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

const BASE = "https://rum.us-east-1.amazonaws.com";
const APP_MONITOR_ID = "11111111-2222-3333-4444-555555555555";
const RESOURCE_ARN = "arn:aws:rum:us-east-1:123456789012:appmonitor/my-monitor";

describe("URL helpers", () => {
  test("splitTemplate separates the documented fragment into query keys", () => {
    expect(splitTemplate("/tags/{ResourceArn}#tagKeys")).toEqual({
      path: "/tags/{ResourceArn}",
      fragmentKeys: ["tagKeys"],
    });
    expect(
      splitTemplate("/rummetrics/{AppMonitorName}/metrics#destination&metricDefinitionIds").fragmentKeys
    ).toEqual(["destination", "metricDefinitionIds"]);
    expect(splitTemplate("/appmonitor")).toEqual({ path: "/appmonitor", fragmentKeys: [] });
  });

  test("fillPath substitutes and encodes path parameters", () => {
    expect(fillPath("/appmonitor/{Name}", { Name: "m1" })).toBe("/appmonitor/m1");
    expect(fillPath("/tags/{ResourceArn}", { ResourceArn: RESOURCE_ARN })).toBe(
      `/tags/${encodeURIComponent(RESOURCE_ARN)}`
    );
    expect(() => fillPath("/appmonitor/{Name}", {})).toThrow(/Missing required path/);
  });

  test("encodePathParam rejects traversal and control-character payloads", () => {
    expect(encodePathParam("ok-name")).toBe("ok-name");
    expect(() => encodePathParam("..")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("../etc/passwd")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\r\nInjected: 1")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\\b")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("")).toThrow(/Empty path parameter/);
  });

  test("appendQuery drops empty values and expands arrays", () => {
    expect(appendQuery("/appmonitors", { nextToken: undefined, maxResults: undefined })).toBe(
      "/appmonitors"
    );
    expect(appendQuery("/appmonitors", { maxResults: 5 })).toBe("/appmonitors?maxResults=5");
    expect(appendQuery("/tags/x", { tagKeys: ["a", "b"] })).toBe("/tags/x?tagKeys=a&tagKeys=b");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/appmonitor")).toBe(`${BASE}/appmonitor`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });
});

describe("RumClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/appmonitor")).toBe(`${BASE}/appmonitor`);
    expect(new RumClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://rum.eu-west-1.amazonaws.com/"
    );
  });

  test("getAppMonitor GETs the templated path and returns the app monitor", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ AppMonitor: { Name: "m1", Id: APP_MONITOR_ID, State: "ACTIVE" } })
    );
    const client = new RumClient({ fetch, headers: { "X-Amz-Security-Token": "s" } });

    const res = await client.getAppMonitor({ Name: "m1" });

    expect(res.AppMonitor?.Name).toBe("m1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/appmonitor/m1`);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
  });

  test("createAppMonitor POSTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ Id: APP_MONITOR_ID }));
    const client = new RumClient({ fetch });

    const res = await client.createAppMonitor({
      Name: "m1",
      Domain: "example.com",
      CwLogEnabled: true,
    });

    expect(res.Id).toBe(APP_MONITOR_ID);
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/appmonitor`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.Name).toBe("m1");
    expect(sent.Domain).toBe("example.com");
    expect(sent.CwLogEnabled).toBe(true);
  });

  test("untagResource expands tagKeys into repeated query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new RumClient({ fetch });

    await client.untagResource({ ResourceArn: RESOURCE_ARN, tagKeys: ["k1", "k2"] });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    const url = new URL(call.url);
    expect(url.pathname).toBe(`/tags/${encodeURIComponent(RESOURCE_ARN)}`);
    expect(url.searchParams.getAll("tagKeys")).toEqual(["k1", "k2"]);
  });

  test("batchGetRumMetricDefinitions forwards destination as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ MetricDefinitions: [{ MetricDefinitionId: "md-1", Name: "JsErrorCount" }], NextToken: "t2" })
    );
    const client = new RumClient({ fetch });

    const res = await client.batchGetRumMetricDefinitions({
      AppMonitorName: "m1",
      destination: "CloudWatch",
      maxResults: 10,
    });

    expect(res.NextToken).toBe("t2");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/rummetrics/m1/metrics?destination=CloudWatch&maxResults=10`);
  });

  test("putRumEvents posts the batch to the trailing-slash collection path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new RumClient({ fetch });

    await client.putRumEvents({
      Id: APP_MONITOR_ID,
      AppMonitorDetails: { id: APP_MONITOR_ID, name: "m1", version: "1.0.0" },
      BatchId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
      RumEvents: [
        {
          id: "e1",
          timestamp: "2024-01-01T00:00:00Z",
          type: "com.amazon.rum.page_view_event",
          details: "{}",
        },
      ],
      UserDetails: { sessionId: APP_MONITOR_ID, userId: APP_MONITOR_ID },
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/appmonitors/${APP_MONITOR_ID}/`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.BatchId).toBe("aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee");
    expect(Array.isArray(sent.RumEvents)).toBe(true);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ AppMonitorSummaries: [] });
    });
    const client = new RumClient({ fetch, maxRetries: 2 });

    const res = await client.listAppMonitors();

    expect(res.AppMonitorSummaries).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws RumApiError with the parsed body on a 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new RumClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteAppMonitor({ Name: "m1" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(RumApiError);
    const apiError = caught as RumApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new RumClient({ fetch, maxRetries: 1 });

    await expect(client.getAppMonitor({ Name: "m1" })).rejects.toBeInstanceOf(RumApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new RumClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listAppMonitors()).rejects.toThrow();
  });

  test("every endpoint path resolves onto the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const parts = splitTemplate(endpoint.path);
      const concrete = fillPath(parts.path, {
        AppMonitorName: "m1",
        Name: "m1",
        Id: APP_MONITOR_ID,
        ResourceArn: RESOURCE_ARN,
      });
      const url = new URL(client.buildUrl(concrete));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 17 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(17);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(17);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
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
    expect(findTool("GetAppMonitor")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetAppMonitor")?.inputSchema.safeParse({ Name: "m1" }).success).toBe(true);
    expect(findTool("GetAppMonitor")?.inputSchema.safeParse({ Name: ".bad" }).success).toBe(false);
    expect(
      findTool("PutRumEvents")?.inputSchema.safeParse({
        Id: "not-a-uuid",
        AppMonitorDetails: {},
        BatchId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
        RumEvents: [],
        UserDetails: {},
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ ResourceArn: RESOURCE_ARN, Tags: { env: "prod" } }));
    const client = new RumClient({ fetch });

    const res = await callTool("ListTagsForResource", { ResourceArn: RESOURCE_ARN }, client);

    expect((res as { Tags?: Record<string, string> }).Tags?.env).toBe("prod");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/tags/${encodeURIComponent(RESOURCE_ARN)}`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new RumClient({ fetch });

    await expect(callTool("GetAppMonitor", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
