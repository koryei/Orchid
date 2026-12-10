import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  InternetMonitorApiError,
  InternetMonitorClient,
  SDK_ENDPOINTS,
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

const BASE = "https://internetmonitor.us-east-1.api.aws";
const MONITOR_ARN = "arn:aws:cloudwatch:us-east-1:123456789012:monitor/m1";

describe("URL helpers", () => {
  test("splitTemplate separates the documented fragment into query keys", () => {
    expect(splitTemplate("/tags/{ResourceArn}#tagKeys")).toEqual({
      path: "/tags/{ResourceArn}",
      fragmentKeys: ["tagKeys"],
    });
    expect(splitTemplate("/v20210603/Monitors")).toEqual({
      path: "/v20210603/Monitors",
      fragmentKeys: [],
    });
  });

  test("fillPath substitutes and encodes path parameters", () => {
    expect(fillPath("/v20210603/Monitors/{MonitorName}", { MonitorName: "m1" })).toBe(
      "/v20210603/Monitors/m1"
    );
    expect(fillPath("/tags/{ResourceArn}", { ResourceArn: "arn:aws:s3:::b" })).toBe(
      "/tags/arn%3Aaws%3As3%3A%3A%3Ab"
    );
    expect(() => fillPath("/v20210603/Monitors/{MonitorName}", {})).toThrow(
      /Missing required path parameter/
    );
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
    expect(appendQuery("/v20210603/Monitors", { NextToken: undefined, MaxResults: undefined })).toBe(
      "/v20210603/Monitors"
    );
    expect(appendQuery("/v20210603/Monitors", { MaxResults: 5 })).toBe(
      "/v20210603/Monitors?MaxResults=5"
    );
    expect(appendQuery("/tags/x", { tagKeys: ["a", "b"] })).toBe("/tags/x?tagKeys=a&tagKeys=b");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/v20210603/Monitors")).toBe(`${BASE}/v20210603/Monitors`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });
});

describe("InternetMonitorClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/v20210603/Monitors")).toBe(`${BASE}/v20210603/Monitors`);
    expect(new InternetMonitorClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://internetmonitor.eu-west-1.api.aws/"
    );
  });

  test("createMonitor POSTs the PascalCase JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ Arn: MONITOR_ARN, Status: "ACTIVE" }));
    const client = new InternetMonitorClient({ fetch, headers: { "X-Amz-Security-Token": "s" } });

    const res = await client.createMonitor({
      MonitorName: "m1",
      MaxCityNetworksToMonitor: 100,
      TrafficPercentageToMonitor: 50,
    });

    expect(res.Status).toBe("ACTIVE");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/v20210603/Monitors`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.MonitorName).toBe("m1");
    expect(sent.MaxCityNetworksToMonitor).toBe(100);
  });

  test("getMonitor encodes the path parameter and returns the monitor", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ MonitorName: "m1", MonitorArn: MONITOR_ARN, Resources: [], Status: "ACTIVE" })
    );
    const client = new InternetMonitorClient({ fetch });

    const res = await client.getMonitor({ MonitorName: "m1" });

    expect(res.MonitorName).toBe("m1");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/v20210603/Monitors/m1`);
    expect(call.body).toBeUndefined();
  });

  test("deleteMonitor issues DELETE without a body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new InternetMonitorClient({ fetch });

    await client.deleteMonitor({ MonitorName: "m1" });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/v20210603/Monitors/m1`);
    expect(call.body).toBeUndefined();
  });

  test("updateMonitor PATCHes the body and keeps MonitorName in the path only", async () => {
    const { fetch, calls } = mockFetch(() => json({ MonitorArn: MONITOR_ARN, Status: "INACTIVE" }));
    const client = new InternetMonitorClient({ fetch });

    const res = await client.updateMonitor({
      MonitorName: "m1",
      Status: "INACTIVE",
      TrafficPercentageToMonitor: 100,
    });

    expect(res.Status).toBe("INACTIVE");
    const call = callAt(calls, 0);
    expect(call.method).toBe("PATCH");
    expect(call.url).toBe(`${BASE}/v20210603/Monitors/m1`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.Status).toBe("INACTIVE");
    expect(sent.MonitorName).toBeUndefined();
  });

  test("listMonitors forwards pagination and status as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ Monitors: [], NextToken: "t2" }));
    const client = new InternetMonitorClient({ fetch });

    const res = await client.listMonitors({ MaxResults: 10, NextToken: "t1", MonitorStatus: "ACTIVE" });

    expect(res.NextToken).toBe("t2");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(
      `${BASE}/v20210603/Monitors?MaxResults=10&NextToken=t1&MonitorStatus=ACTIVE`
    );
  });

  test("getHealthEvent encodes the slash-containing event id", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ EventId: "ev/1", EventArn: MONITOR_ARN, Status: "ACTIVE", ImpactType: "AVAILABILITY" })
    );
    const client = new InternetMonitorClient({ fetch });

    const res = await client.getHealthEvent({ MonitorName: "m1", EventId: "ev/1" });

    expect(res.EventId).toBe("ev/1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/v20210603/Monitors/m1/HealthEvents/ev%2F1`);
  });

  test("listHealthEvents keeps the monitor in the path and filters in the query", async () => {
    const { fetch, calls } = mockFetch(() => json({ HealthEvents: [] }));
    const client = new InternetMonitorClient({ fetch });

    await client.listHealthEvents({
      MonitorName: "m1",
      MaxResults: 5,
      EventStatus: "RESOLVED",
      StartTime: "2024-01-31T12:00:00Z",
    });

    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(url.pathname).toBe("/v20210603/Monitors/m1/HealthEvents");
    expect(url.searchParams.get("MaxResults")).toBe("5");
    expect(url.searchParams.get("EventStatus")).toBe("RESOLVED");
    expect(url.searchParams.get("StartTime")).toBe("2024-01-31T12:00:00Z");
  });

  test("listTagsForResource GETs the encoded ARN path", async () => {
    const { fetch, calls } = mockFetch(() => json({ Tags: { env: "prod" } }));
    const client = new InternetMonitorClient({ fetch });

    const res = await client.listTagsForResource({ ResourceArn: MONITOR_ARN });

    expect(res.Tags?.env).toBe("prod");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/tags/${encodeURIComponent(MONITOR_ARN)}`);
  });

  test("tagResource POSTs the tag map", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new InternetMonitorClient({ fetch });

    await client.tagResource({ ResourceArn: MONITOR_ARN, Tags: { env: "prod" } });

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/tags/${encodeURIComponent(MONITOR_ARN)}`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.Tags).toEqual({ env: "prod" });
  });

  test("untagResource expands tagKeys into repeated query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new InternetMonitorClient({ fetch });

    await client.untagResource({ ResourceArn: MONITOR_ARN, tagKeys: ["k1", "k2"] });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    const url = new URL(call.url);
    expect(url.pathname).toBe(`/tags/${encodeURIComponent(MONITOR_ARN)}`);
    expect(url.searchParams.getAll("tagKeys")).toEqual(["k1", "k2"]);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Monitors: [] });
    });
    const client = new InternetMonitorClient({ fetch, maxRetries: 2 });

    const res = await client.listMonitors();

    expect(res.Monitors).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws InternetMonitorApiError with the parsed body on a 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new InternetMonitorClient({ fetch });

    let caught: unknown;
    try {
      await client.getMonitor({ MonitorName: "m1" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(InternetMonitorApiError);
    const apiError = caught as InternetMonitorApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new InternetMonitorClient({ fetch, maxRetries: 1 });

    await expect(client.getMonitor({ MonitorName: "m1" })).rejects.toBeInstanceOf(
      InternetMonitorApiError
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
    const client = new InternetMonitorClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listMonitors()).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new InternetMonitorClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.listTagsForResource({ ResourceArn: MONITOR_ARN })).rejects.toThrow();
  });

  test("every endpoint path resolves onto the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const parts = splitTemplate(endpoint.path);
      const concrete = fillPath(parts.path, {
        MonitorName: "m1",
        EventId: "ev1",
        ResourceArn: MONITOR_ARN,
      });
      const url = new URL(client.buildUrl(concrete));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 10 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(10);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(10);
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
    expect(findTool("GetMonitor")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetMonitor")?.inputSchema.safeParse({ MonitorName: "m1" }).success).toBe(true);
    expect(findTool("GetMonitor")?.inputSchema.safeParse({ MonitorName: "bad name/../x" }).success).toBe(
      false
    );
    expect(
      findTool("CreateMonitor")?.inputSchema.safeParse({ MonitorName: "m1", TrafficPercentageToMonitor: 0 })
        .success
    ).toBe(false);
    expect(
      findTool("CreateMonitor")?.inputSchema.safeParse({ MonitorName: "m1", UnknownField: 1 }).success
    ).toBe(false);
    expect(
      findTool("UntagResource")?.inputSchema.safeParse({ ResourceArn: "arn:aws:x", tagKeys: [] }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ Tags: { env: "prod" } }));
    const client = new InternetMonitorClient({ fetch });

    const res = await callTool("ListTagsForResource", { ResourceArn: MONITOR_ARN }, client);

    expect((res as { Tags?: Record<string, string> }).Tags?.env).toBe("prod");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/tags/${encodeURIComponent(MONITOR_ARN)}`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new InternetMonitorClient({ fetch });

    await expect(callTool("GetMonitor", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
