import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  OPERATION_IDS,
  PiApiError,
  PiClient,
  SDK_ENDPOINTS,
  appendQuery,
  createClient,
  resolveSameOrigin,
  type JsonObject,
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
    headers: { "Content-Type": "application/x-amz-json-1.1" },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://pi.us-east-1.amazonaws.com";
const IDENT = "db-FAIHNTYBKTGAUSUZQYPDS2GW4A";
const START = "2024-05-01T00:00:00Z";
const END = "2024-05-01T01:00:00Z";

describe("PiClient", () => {
  test("defaults to the us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/#X-Amz-Target=PerformanceInsightsv20180227.GetResourceMetadata")).toBe(
      `${BASE}/#X-Amz-Target=PerformanceInsightsv20180227.GetResourceMetadata`
    );
    expect(new PiClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://pi.eu-west-1.amazonaws.com/"
    );
    expect(new PiClient().operationPath("GetResourceMetrics")).toBe(
      "/#X-Amz-Target=PerformanceInsightsv20180227.GetResourceMetrics"
    );
  });

  test("describeDimensionKeys POSTs JSON with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Keys: [{ Dimensions: { "db.sql.id": "abc" }, Total: 12.5 }] })
    );
    const client = new PiClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.describeDimensionKeys({
      ServiceType: "RDS",
      Identifier: IDENT,
      StartTime: START,
      EndTime: END,
      Metric: "db.load.avg",
      GroupBy: { Group: "db.sql", Limit: 5 },
    });

    expect(res.Keys?.[0]?.Total).toBe(12.5);
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=PerformanceInsightsv20180227.DescribeDimensionKeys`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe(
      "PerformanceInsightsv20180227.DescribeDimensionKeys"
    );
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.ServiceType).toBe("RDS");
    expect(sent.GroupBy).toEqual({ Group: "db.sql", Limit: 5 });
  });

  test("getResourceMetrics keeps pagination params in the query string before the fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({ MetricList: [], NextToken: "tok-2" }));
    const client = new PiClient({ fetch });

    const res = await client.getResourceMetrics({
      ServiceType: "DOCDB",
      Identifier: IDENT,
      MetricQueries: [{ Metric: "db.load.avg" }],
      StartTime: START,
      EndTime: END,
      MaxResults: 5,
      NextToken: "tok-1",
      PeriodAlignment: "START_TIME",
    });

    expect(res.NextToken).toBe("tok-2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?MaxResults=5&NextToken=tok-1#X-Amz-Target=PerformanceInsightsv20180227.GetResourceMetrics`
    );
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.PeriodAlignment).toBe("START_TIME");
  });

  test("getResourceMetadata sends the operation selector with its request body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Identifier: IDENT, Features: { "sql-details": { Status: "ENABLED" } } })
    );
    const client = new PiClient({ fetch });

    const res = await client.getResourceMetadata({ ServiceType: "RDS", Identifier: IDENT });

    expect(res.Features?.["sql-details"]?.Status).toBe("ENABLED");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=PerformanceInsightsv20180227.GetResourceMetadata`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ ServiceType: "RDS", Identifier: IDENT });
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/#T", { a: undefined })).toBe("/#T");
    expect(appendQuery("/#T", { a: "1" })).toBe("/?a=1#T");
    expect(appendQuery("/?x=0#T", { a: "1" })).toBe("/?x=0&a=1#T");
    expect(appendQuery("/plain", { a: "1" })).toBe("/plain?a=1");
  });

  test("retries on a 503 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ Dimensions: [{ Value: "SELECT 1", Status: "AVAILABLE" }] });
    });
    const client = new PiClient({ fetch, maxRetries: 2 });

    const res = await client.getDimensionKeyDetails({
      ServiceType: "RDS",
      Identifier: IDENT,
      Group: "db.sql",
      GroupIdentifier: "db.sql.id",
    });

    expect(res.Dimensions?.[0]?.Status).toBe("AVAILABLE");
    expect(calls).toHaveLength(2);
  });

  test("throws PiApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "InvalidArgumentException", message: "bad identifier" }, 400)
    );
    const client = new PiClient({ fetch });

    let caught: unknown;
    try {
      await client.listAvailableResourceMetrics({
        ServiceType: "RDS",
        Identifier: IDENT,
        MetricTypes: ["db"],
      });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(PiApiError);
    const apiError = caught as PiApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("InvalidArgumentException");
    expect((apiError.body as JsonObject).message).toBe("bad identifier");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new PiClient({ fetch, maxRetries: 1 });

    await expect(
      client.listAvailableResourceDimensions({
        ServiceType: "RDS",
        Identifier: IDENT,
        Metrics: ["db.load"],
      })
    ).rejects.toBeInstanceOf(PiApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new PiClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.getResourceMetadata({ ServiceType: "RDS", Identifier: IDENT })
    ).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new PiClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(
      client.getDimensionKeyDetails({
        ServiceType: "RDS",
        Identifier: IDENT,
        Group: "db.sql",
        GroupIdentifier: "db.sql.id",
      })
    ).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/#X-Amz-Target=PerformanceInsightsv20180227.GetResourceMetadata")).toBe(
      `${BASE}/#X-Amz-Target=PerformanceInsightsv20180227.GetResourceMetadata`
    );
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.hash).toBe(`#X-Amz-Target=PerformanceInsightsv20180227.${endpoint.operationId}`);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 6 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(6);
    expect(OPERATION_IDS).toHaveLength(6);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(6);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=PerformanceInsightsv20180227.")).toBe(true);
      expect(endpoint.path.endsWith(endpoint.operationId)).toBe(true);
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
    expect(findTool("DescribeDimensionKeys")?.inputSchema.safeParse({}).success).toBe(false);
    const validDescribe = {
      ServiceType: "RDS",
      Identifier: IDENT,
      StartTime: START,
      EndTime: END,
      Metric: "db.load.avg",
      GroupBy: { Group: "db.sql" },
    };
    expect(findTool("DescribeDimensionKeys")?.inputSchema.safeParse(validDescribe).success).toBe(
      true
    );
    expect(
      findTool("GetResourceMetadata")?.inputSchema.safeParse({ ServiceType: "ELASTICACHE", Identifier: IDENT })
        .success
    ).toBe(false);
    expect(findTool("GetResourceMetrics")?.inputSchema.safeParse({ ...validDescribe, MaxResults: 5000 }).success).toBe(
      false
    );
    expect(findTool("GetDimensionKeyDetails")?.inputSchema.safeParse({ ServiceType: "RDS" }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Metrics: [{ Metric: "db.load.avg", Unit: "Average active sessions" }] })
    );
    const client = new PiClient({ fetch });

    const res = await callTool(
      "ListAvailableResourceMetrics",
      { ServiceType: "RDS", Identifier: IDENT, MetricTypes: ["db"], MaxResults: 2 },
      client
    );

    const metrics = (res as { Metrics?: Array<{ Metric?: string }> }).Metrics ?? [];
    expect(metrics[0]?.Metric).toBe("db.load.avg");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?MaxResults=2#X-Amz-Target=PerformanceInsightsv20180227.ListAvailableResourceMetrics`
    );
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe(
      "PerformanceInsightsv20180227.ListAvailableResourceMetrics"
    );
    expect((JSON.parse(call.body ?? "{}") as JsonObject).MetricTypes).toEqual(["db"]);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new PiClient({ fetch });

    await expect(callTool("GetResourceMetadata", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
