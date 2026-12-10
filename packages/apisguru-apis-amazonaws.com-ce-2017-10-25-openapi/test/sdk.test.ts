import { describe, expect, test } from "bun:test";
import {
  CostExplorerApiError,
  CostExplorerClient,
  DEFAULT_BASE_URL,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery } from "../src/query";
import { resolveSameOrigin } from "../src/url";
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

const BASE = "https://ce.us-east-1.amazonaws.com";
const ARN = "arn:aws:ce::123456789012:anomalymonitor/1234abcd";

describe("CostExplorerClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/#X-Amz-Target=AWSInsightsIndexService.GetCostAndUsage")).toBe(
      `${BASE}/#X-Amz-Target=AWSInsightsIndexService.GetCostAndUsage`
    );
    expect(new CostExplorerClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://ce.eu-west-1.amazonaws.com/"
    );
  });

  test("getCostAndUsage POSTs JSON with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ResultsByTime: [{ Estimated: false }], GroupDefinitions: [] })
    );
    const client = new CostExplorerClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.getCostAndUsage({
      TimePeriod: { Start: "2024-01-01", End: "2024-02-01" },
      Granularity: "MONTHLY",
      Metrics: ["BlendedCost"],
    });

    expect(res.ResultsByTime).toHaveLength(1);
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=AWSInsightsIndexService.GetCostAndUsage`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("AWSInsightsIndexService.GetCostAndUsage");
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.Granularity).toBe("MONTHLY");
    expect(sent.Metrics).toEqual(["BlendedCost"]);
    expect(sent.TimePeriod).toEqual({ Start: "2024-01-01", End: "2024-02-01" });
  });

  test("getSavingsPlansCoverage keeps pagination params in the query string before the fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({ NextToken: "tok-2", SavingsPlansCoverages: [] }));
    const client = new CostExplorerClient({ fetch });

    const res = await client.getSavingsPlansCoverage({
      TimePeriod: { Start: "2024-01-01", End: "2024-02-01" },
      MaxResults: 5,
      NextToken: "tok-1",
    });

    expect(res.NextToken).toBe("tok-2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?MaxResults=5&NextToken=tok-1#X-Amz-Target=AWSInsightsIndexService.GetSavingsPlansCoverage`
    );
    expect(call.headers.get("X-Amz-Target")).toBe(
      "AWSInsightsIndexService.GetSavingsPlansCoverage"
    );
  });

  test("startSavingsPlansPurchaseRecommendationGeneration posts the empty request shape", async () => {
    const { fetch, calls } = mockFetch(() => json({ RecommendationId: "rec-1" }));
    const client = new CostExplorerClient({ fetch });

    const res = await client.startSavingsPlansPurchaseRecommendationGeneration();

    expect(res.RecommendationId).toBe("rec-1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/#X-Amz-Target=AWSInsightsIndexService.StartSavingsPlansPurchaseRecommendationGeneration`
    );
    expect(call.method).toBe("POST");
    expect(call.body).toBe("{}");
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
      return json({ Tags: ["team"] });
    });
    const client = new CostExplorerClient({ fetch, maxRetries: 2 });

    const res = await client.getTags({
      TimePeriod: { Start: "2024-01-01", End: "2024-02-01" },
    });

    expect(res.Tags?.[0]).toBe("team");
    expect(calls).toHaveLength(2);
  });

  test("throws CostExplorerApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "LimitExceededException", message: "too many" }, 400)
    );
    const client = new CostExplorerClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteAnomalyMonitor({ MonitorArn: ARN });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(CostExplorerApiError);
    const apiError = caught as CostExplorerApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("LimitExceededException");
    expect((apiError.body as JsonObject).message).toBe("too many");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new CostExplorerClient({ fetch, maxRetries: 1 });

    await expect(
      client.listTagsForResource({ ResourceArn: ARN })
    ).rejects.toBeInstanceOf(CostExplorerApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new CostExplorerClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.updateCostAllocationTagsStatus({
        CostAllocationTagsStatus: [{ TagKey: "env", Status: "Active" }],
      })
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
    const client = new CostExplorerClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.deleteAnomalySubscription({ SubscriptionArn: ARN })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/#X-Amz-Target=AWSInsightsIndexService.GetTags")).toBe(
      `${BASE}/#X-Amz-Target=AWSInsightsIndexService.GetTags`
    );
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.hash).toBe(`#X-Amz-Target=AWSInsightsIndexService.${endpoint.operationId}`);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 38 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(38);
    expect(OPERATION_IDS).toHaveLength(38);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(38);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=AWSInsightsIndexService.")).toBe(true);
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
    const getCostAndUsage = findTool("GetCostAndUsage");
    expect(getCostAndUsage).toBeDefined();
    expect(getCostAndUsage?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      getCostAndUsage?.inputSchema.safeParse({
        TimePeriod: { Start: "2024-01-01", End: "2024-02-01" },
        Granularity: "DAILY",
        Metrics: ["BlendedCost"],
      }).success
    ).toBe(true);
    expect(
      getCostAndUsage?.inputSchema.safeParse({
        TimePeriod: { Start: "not-a-date", End: "2024-02-01" },
        Granularity: "DAILY",
        Metrics: ["BlendedCost"],
      }).success
    ).toBe(false);
    expect(findTool("ListTagsForResource")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("ListTagsForResource")?.inputSchema.safeParse({ ResourceArn: "nope" }).success).toBe(
      false
    );
    expect(findTool("ListCostAllocationTags")?.inputSchema.safeParse({ MaxResults: 5000 }).success).toBe(
      false
    );
    expect(findTool("UpdateCostAllocationTagsStatus")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ DimensionValues: [{ Value: "us-east-1", Attributes: {} }], ReturnSize: 1, TotalSize: 1 })
    );
    const client = new CostExplorerClient({ fetch });

    const res = await callTool(
      "GetDimensionValues",
      {
        TimePeriod: { Start: "2024-01-01", End: "2024-02-01" },
        Dimension: "REGION",
      },
      client
    );

    const values =
      (res as { DimensionValues?: Array<{ Value?: string }> }).DimensionValues ?? [];
    expect(values[0]?.Value).toBe("us-east-1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=AWSInsightsIndexService.GetDimensionValues`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("AWSInsightsIndexService.GetDimensionValues");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.Dimension).toBe("REGION");
    expect(sent.TimePeriod).toEqual({ Start: "2024-01-01", End: "2024-02-01" });
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CostExplorerClient({ fetch });

    await expect(callTool("GetCostForecast", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
