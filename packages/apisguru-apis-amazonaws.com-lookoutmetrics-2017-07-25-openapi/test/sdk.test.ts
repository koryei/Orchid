import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  LookoutMetricsApiError,
  LookoutMetricsClient,
  SDK_ENDPOINTS,
  appendQuery,
  createClient,
  fillPath,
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

function mockFetch(responder: Responder): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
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

const BASE = "https://lookoutmetrics.us-east-1.amazonaws.com";
const DETECTOR_ARN = "arn:aws:lookoutmetrics:us-east-1:123456789012:AnomalyDetector:det-1";
const ALERT_ARN = "arn:aws:lookoutmetrics:us-east-1:123456789012:Alert:alert-1";
const GROUP_ID = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";

describe("LookoutMetricsClient", () => {
  test("defaults to the us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/ListAlerts")).toBe(`${BASE}/ListAlerts`);
    expect(new LookoutMetricsClient({ region: "eu-west-1" }).buildUrl("/ListAlerts")).toBe(
      "https://lookoutmetrics.eu-west-1.amazonaws.com/ListAlerts"
    );
    expect(createClient().origin).toBe(BASE);
  });

  test("createAnomalyDetector POSTs JSON to /CreateAnomalyDetector", async () => {
    const { fetch, calls } = mockFetch(() => json({ AnomalyDetectorArn: DETECTOR_ARN }));
    const client = new LookoutMetricsClient({
      fetch,
      headers: { Authorization: "AWS4-HMAC-SHA256" },
    });

    const res = await client.createAnomalyDetector({
      AnomalyDetectorName: "det",
      AnomalyDetectorConfig: { AnomalyDetectorFrequency: "PT5M" },
    });

    expect(res.AnomalyDetectorArn).toBe(DETECTOR_ARN);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/CreateAnomalyDetector`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.AnomalyDetectorName).toBe("det");
  });

  test("describeAnomalyDetectionExecutions forwards the body and pagination query", async () => {
    const { fetch, calls } = mockFetch(() => json({ ExecutionList: [], NextToken: "tok-2" }));
    const client = new LookoutMetricsClient({ fetch });

    const res = await client.describeAnomalyDetectionExecutions(
      { AnomalyDetectorArn: DETECTOR_ARN, MaxResults: 5 },
      { NextToken: "tok-1" }
    );

    expect(res.NextToken).toBe("tok-2");
    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(`${url.origin}${url.pathname}`).toBe(`${BASE}/DescribeAnomalyDetectionExecutions`);
    expect(url.searchParams.get("NextToken")).toBe("tok-1");
    expect(call.method).toBe("POST");
    expect(JSON.parse(call.body ?? "{}")).toMatchObject({
      AnomalyDetectorArn: DETECTOR_ARN,
      MaxResults: 5,
    });
  });

  test("listTagsForResource interpolates and URL-encodes the path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ Tags: {} }));
    const client = new LookoutMetricsClient({ fetch });

    await client.listTagsForResource("arn:aws:lookoutmetrics:us-east-1:1:AnomalyDetector:det/one");

    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/tags/arn%3Aaws%3Alookoutmetrics%3Aus-east-1%3A1%3AAnomalyDetector%3Adet%2Fone`
    );
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
  });

  test("untagResource sends tagKeys as a repeated query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new LookoutMetricsClient({ fetch });

    await client.untagResource(DETECTOR_ARN, ["a", "b"]);

    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(`${url.origin}${url.pathname}`).toBe(`${BASE}/tags/${encodeURIComponent(DETECTOR_ARN)}`);
    expect(url.searchParams.getAll("tagKeys")).toEqual(["a", "b"]);
    expect(call.method).toBe("DELETE");
  });

  test("tagResource POSTs the tag map to the resource path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new LookoutMetricsClient({ fetch });

    await client.tagResource(DETECTOR_ARN, { Tags: { team: "metrics" } });

    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/tags/${encodeURIComponent(DETECTOR_ARN)}`);
    expect(call.method).toBe("POST");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ Tags: { team: "metrics" } });
  });

  test("fillPath rejects missing parameters", () => {
    expect(fillPath("/tags/{resourceArn}", { resourceArn: "x" })).toBe("/tags/x");
    expect(() => fillPath("/tags/{resourceArn}", {})).toThrow(/Missing path parameter: resourceArn/);
  });

  test("appendQuery drops empty values and preserves fragments", () => {
    expect(appendQuery("/ListAlerts", { MaxResults: undefined })).toBe("/ListAlerts");
    expect(appendQuery("/ListAlerts", { MaxResults: "1" })).toBe("/ListAlerts?MaxResults=1");
    expect(appendQuery("/tags/x#tagKeys", { tagKeys: ["k"] })).toBe("/tags/x?tagKeys=k#tagKeys");
  });

  test("retries on 503 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ AlertArn: ALERT_ARN });
    });
    const client = new LookoutMetricsClient({ fetch, maxRetries: 2 });

    const res = await client.describeAlert({ AlertArn: ALERT_ARN });

    expect(res.AlertArn).toBe(ALERT_ARN);
    expect(calls).toHaveLength(2);
  });

  test("throws LookoutMetricsApiError with the parsed body on a 400", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad input" }, 400));
    const client = new LookoutMetricsClient({ fetch });

    let caught: unknown;
    try {
      await client.describeMetricSet({ MetricSetArn: DETECTOR_ARN });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(LookoutMetricsApiError);
    const apiError = caught as LookoutMetricsApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).message).toBe("bad input");
    expect(calls).toHaveLength(1);
  });

  test("returns raw text when the response is not JSON", async () => {
    const { fetch } = mockFetch(() => new Response("plain body", { status: 200 }));
    const client = new LookoutMetricsClient({ fetch });

    const res: unknown = await client.describeAlert({ AlertArn: ALERT_ARN });

    expect(res).toBe("plain body");
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/ListAlerts")).toBe(`${BASE}/ListAlerts`);
  });

  test("honours an already aborted external signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new LookoutMetricsClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.listAnomalyDetectors()).rejects.toThrow();
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const filled = endpoint.path.replace(/\{(\w+)\}/g, () => "res");
      const url = new URL(client.buildUrl(filled));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 30 unique operations matching the OpenAPI surface", () => {
    expect(SDK_ENDPOINTS).toHaveLength(30);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(30);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(["GET", "POST", "PUT", "DELETE"]).toContain(endpoint.method);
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
    expect(findTool("DescribeAlert")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("DescribeAlert")?.inputSchema.safeParse({ AlertArn: ALERT_ARN }).success).toBe(
      true
    );
    expect(
      findTool("GetAnomalyGroup")?.inputSchema.safeParse({ AnomalyGroupId: "nope" }).success
    ).toBe(false);
    expect(
      findTool("GetAnomalyGroup")?.inputSchema.safeParse({
        AnomalyGroupId: GROUP_ID,
        AnomalyDetectorArn: DETECTOR_ARN,
      }).success
    ).toBe(true);
    expect(
      findTool("ListAnomalyGroupSummaries")?.inputSchema.safeParse({
        AnomalyDetectorArn: DETECTOR_ARN,
        SensitivityThreshold: 150,
      }).success
    ).toBe(false);
    expect(
      findTool("ListAnomalyGroupSummaries")?.inputSchema.safeParse({
        AnomalyDetectorArn: DETECTOR_ARN,
        SensitivityThreshold: 50,
      }).success
    ).toBe(true);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ MetricSetSummaryList: [] }));
    const client = new LookoutMetricsClient({ fetch });

    const res = await callTool("ListMetricSets", { AnomalyDetectorArn: DETECTOR_ARN }, client);

    expect((res as JsonObject).MetricSetSummaryList).toEqual([]);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/ListMetricSets`);
    expect(call.method).toBe("POST");
    expect(JSON.parse(call.body ?? "{}")).toMatchObject({ AnomalyDetectorArn: DETECTOR_ARN });
  });

  test("handler for a path operation forwards the interpolated path", async () => {
    const { fetch, calls } = mockFetch(() => json({ Tags: { env: "test" } }));
    const client = new LookoutMetricsClient({ fetch });

    const res = await callTool(
      "TagResource",
      { resourceArn: DETECTOR_ARN, tags: { env: "test" } },
      client
    );

    expect(res).toEqual({ Tags: { env: "test" } });
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/tags/${encodeURIComponent(DETECTOR_ARN)}`);
    expect(call.method).toBe("POST");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ Tags: { env: "test" } });
  });

  test("handler maps pagination aliases onto the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ AnomalyGroupSummaryList: [] }));
    const client = new LookoutMetricsClient({ fetch });

    await callTool(
      "ListAnomalyGroupSummaries",
      {
        AnomalyDetectorArn: DETECTOR_ARN,
        SensitivityThreshold: 25,
        maxResults: "3",
        nextToken: "tok-9",
      },
      client
    );

    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(url.searchParams.get("MaxResults")).toBe("3");
    expect(url.searchParams.get("NextToken")).toBe("tok-9");
    expect(JSON.parse(call.body ?? "{}")).toMatchObject({
      AnomalyDetectorArn: DETECTOR_ARN,
      SensitivityThreshold: 25,
    });
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new LookoutMetricsClient({ fetch });

    await expect(callTool("CreateAlert", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
