import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  MarketplaceCommerceAnalyticsApiError,
  MarketplaceCommerceAnalyticsClient,
  SDK_ENDPOINTS,
  createClient,
  endpointForRegion,
  splitTarget,
  type JsonObject,
} from "../src/client";
import { appendQuery, resolveSameOrigin } from "../src/url";
import {
  MCP_TOOLS,
  callTool,
  findTool,
  generateDataSetInputSchema,
  listTools,
  startSupportDataExportInputSchema,
} from "../src/mcp";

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

const BASE = "https://marketplacecommerceanalytics.us-east-1.amazonaws.com";
const GENERATE_PATH = "/#X-Amz-Target=MarketplaceCommerceAnalytics20150701.GenerateDataSet";
const SUPPORT_PATH = "/#X-Amz-Target=MarketplaceCommerceAnalytics20150701.StartSupportDataExport";

const GENERATE_BODY = {
  dataSetType: "daily_business_fees" as const,
  dataSetPublicationDate: "2024-01-31T00:00:00Z",
  roleNameArn: "arn:aws:iam::123456789012:role/marketplace",
  destinationS3BucketName: "my-bucket",
  snsTopicArn: "arn:aws:sns:us-east-1:123456789012:marketplace",
};

const SUPPORT_BODY = {
  dataSetType: "customer_support_contacts_data" as const,
  fromDate: "2024-01-01T00:00:00Z",
  roleNameArn: "arn:aws:iam::123456789012:role/marketplace",
  destinationS3BucketName: "my-bucket",
  snsTopicArn: "arn:aws:sns:us-east-1:123456789012:marketplace",
};

describe("MarketplaceCommerceAnalyticsClient", () => {
  test("defaults to the us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(endpointForRegion("eu-west-2")).toBe(
      "https://marketplacecommerceanalytics.eu-west-2.amazonaws.com"
    );
    expect(endpointForRegion("cn-north-1")).toBe(
      "https://marketplacecommerceanalytics.cn-north-1.amazonaws.com.cn"
    );
    expect(new MarketplaceCommerceAnalyticsClient({ region: "ap-south-1" }).buildUrl("/")).toBe(
      "https://marketplacecommerceanalytics.ap-south-1.amazonaws.com/"
    );
  });

  test("generateDataSet POSTs JSON to the target path with X-Amz-Target", async () => {
    const { fetch, calls } = mockFetch(() => json({ dataSetRequestId: "req-1" }));
    const client = new MarketplaceCommerceAnalyticsClient({
      fetch,
      headers: { "X-Amz-Security-Token": "sess" },
    });

    const res = await client.generateDataSet({
      ...GENERATE_BODY,
      destinationS3Prefix: "reports/",
      customerDefinedValues: { trace: "abc" },
    });

    expect(res.dataSetRequestId).toBe("req-1");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Target")).toBe(
      "MarketplaceCommerceAnalytics20150701.GenerateDataSet"
    );
    expect(call.headers.get("X-Amz-Security-Token")).toBe("sess");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.dataSetType).toBe("daily_business_fees");
    expect(sent.destinationS3Prefix).toBe("reports/");
    expect(sent.customerDefinedValues).toEqual({ trace: "abc" });
  });

  test("startSupportDataExport POSTs JSON to the target path with X-Amz-Target", async () => {
    const { fetch, calls } = mockFetch(() => json({ dataSetRequestId: "req-2" }));
    const client = new MarketplaceCommerceAnalyticsClient({ fetch });

    const res = await client.startSupportDataExport(SUPPORT_BODY);

    expect(res.dataSetRequestId).toBe("req-2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe(
      "MarketplaceCommerceAnalytics20150701.StartSupportDataExport"
    );
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.fromDate).toBe("2024-01-01T00:00:00Z");
  });

  test("splitTarget separates the wire path from the target header value", () => {
    expect(splitTarget(GENERATE_PATH)).toEqual({
      requestPath: "/",
      target: "MarketplaceCommerceAnalytics20150701.GenerateDataSet",
    });
    expect(splitTarget("/#Other")).toEqual({ requestPath: "/#Other" });
    expect(splitTarget("/plain")).toEqual({ requestPath: "/plain" });
    expect(createClient().requestUrl(SUPPORT_PATH)).toBe(`${BASE}/`);
  });

  test("appendQuery drops empty values and preserves fragments", () => {
    expect(appendQuery("/p", { a: undefined })).toBe("/p");
    expect(appendQuery("/p", { a: "1", b: 2 })).toBe("/p?a=1&b=2");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("retries a 429 honouring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ dataSetRequestId: "req-3" });
    });
    const client = new MarketplaceCommerceAnalyticsClient({ fetch, maxRetries: 2 });

    const res = await client.generateDataSet(GENERATE_BODY);

    expect(res.dataSetRequestId).toBe("req-3");
    expect(calls).toHaveLength(2);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new MarketplaceCommerceAnalyticsClient({ fetch, maxRetries: 1 });

    await expect(client.startSupportDataExport(SUPPORT_BODY)).rejects.toBeInstanceOf(
      MarketplaceCommerceAnalyticsApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("surfaces the documented 480 exception as an API error", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 480));
    const client = new MarketplaceCommerceAnalyticsClient({ fetch, maxRetries: 0 });

    let caught: unknown;
    try {
      await client.generateDataSet(GENERATE_BODY);
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(MarketplaceCommerceAnalyticsApiError);
    const apiError = caught as MarketplaceCommerceAnalyticsApiError;
    expect(apiError.status).toBe(480);
    expect((apiError.body as JsonObject).message).toBe("boom");
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new MarketplaceCommerceAnalyticsClient({
      fetch,
      timeoutMs: 1,
      maxRetries: 0,
    });

    await expect(client.generateDataSet(GENERATE_BODY)).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new MarketplaceCommerceAnalyticsClient({
      fetch,
      maxRetries: 0,
      signal: controller.signal,
    });
    controller.abort();

    await expect(client.generateDataSet(GENERATE_BODY)).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/")).toBe(`${BASE}/`);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares both documented POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(2);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "GenerateDataSet",
      "StartSupportDataExport",
    ]);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      const url = new URL(createClient().requestUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe("/");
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
    expect(listed).toHaveLength(2);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    expect(generateDataSetInputSchema.safeParse({}).success).toBe(false);
    expect(
      generateDataSetInputSchema.safeParse({ ...GENERATE_BODY, dataSetType: "unknown" }).success
    ).toBe(false);
    expect(
      generateDataSetInputSchema.safeParse({ ...GENERATE_BODY, dataSetPublicationDate: "nope" })
        .success
    ).toBe(false);
    expect(
      generateDataSetInputSchema.safeParse({
        ...GENERATE_BODY,
        customerDefinedValues: {},
      }).success
    ).toBe(false);
    expect(
      generateDataSetInputSchema.safeParse({
        ...GENERATE_BODY,
        customerDefinedValues: { a: "1", b: "2", c: "3", d: "4", e: "5", f: "6" },
      }).success
    ).toBe(false);
    expect(generateDataSetInputSchema.safeParse(GENERATE_BODY).success).toBe(true);

    expect(startSupportDataExportInputSchema.safeParse({}).success).toBe(false);
    expect(
      startSupportDataExportInputSchema.safeParse({
        ...SUPPORT_BODY,
        dataSetType: "daily_business_fees",
      }).success
    ).toBe(false);
    expect(startSupportDataExportInputSchema.safeParse(SUPPORT_BODY).success).toBe(true);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handlers execute the SDK calls through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ dataSetRequestId: "req-mcp" }));
    const client = new MarketplaceCommerceAnalyticsClient({ fetch });

    const generated = await callTool("GenerateDataSet", GENERATE_BODY, client);
    expect((generated as { dataSetRequestId?: string }).dataSetRequestId).toBe("req-mcp");

    const exported = await callTool("StartSupportDataExport", SUPPORT_BODY, client);
    expect((exported as { dataSetRequestId?: string }).dataSetRequestId).toBe("req-mcp");

    expect(calls).toHaveLength(2);
    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe(
      "MarketplaceCommerceAnalytics20150701.GenerateDataSet"
    );
    expect(callAt(calls, 1).headers.get("X-Amz-Target")).toBe(
      "MarketplaceCommerceAnalytics20150701.StartSupportDataExport"
    );
  });

  test("handlers validate input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MarketplaceCommerceAnalyticsClient({ fetch });

    await expect(callTool("GenerateDataSet", {}, client)).rejects.toThrow();
    await expect(callTool("StartSupportDataExport", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
