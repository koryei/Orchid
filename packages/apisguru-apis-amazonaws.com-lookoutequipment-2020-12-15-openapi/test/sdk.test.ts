import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  LookoutEquipmentApiError,
  LookoutEquipmentClient,
  SDK_ENDPOINTS,
  createClient,
  operationPath,
  type JsonObject,
} from "../src/client";
import { appendQuery, resolveSameOrigin } from "../src/url";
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

const BASE = "https://lookoutequipment.us-east-1.amazonaws.com";
const DATASET_ARN =
  "arn:aws:lookoutequipment:us-east-1:123456789012:dataset/plant-pumps";
const SCHEDULER_ARN =
  "arn:aws:lookoutequipment:us-east-1:123456789012:inference-scheduler/pumps-hourly";

describe("LookoutEquipmentClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(new LookoutEquipmentClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://lookoutequipment.eu-west-1.amazonaws.com/"
    );
  });

  test("createDataset POSTs JSON with the service target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ DatasetName: "plant-pumps", DatasetArn: DATASET_ARN, Status: "CREATED" })
    );
    const client = new LookoutEquipmentClient({
      fetch,
      headers: { "X-Amz-Security-Token": "session" },
    });

    const res = await client.createDataset({ DatasetName: "plant-pumps", ClientToken: "tok-1" });

    expect(res.DatasetArn).toBe(DATASET_ARN);
    expect(res.Status).toBe("CREATED");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=AWSLookoutEquipmentFrontendService.CreateDataset`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Target")).toBe(
      "AWSLookoutEquipmentFrontendService.CreateDataset"
    );
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.DatasetName).toBe("plant-pumps");
  });

  test("describeModel returns the described model", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ModelName: "pump-model", Status: "SUCCESS", ActiveModelVersion: 2 })
    );
    const client = new LookoutEquipmentClient({ fetch });

    const res = await client.describeModel({ ModelName: "pump-model" });

    expect(res.Status).toBe("SUCCESS");
    expect(res.ActiveModelVersion).toBe(2);
    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe(
      "AWSLookoutEquipmentFrontendService.DescribeModel"
    );
  });

  test("listModels keeps pagination params in the query string", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ModelSummaries: [{ ModelName: "pump-model" }], NextToken: "t2" })
    );
    const client = new LookoutEquipmentClient({ fetch });

    const res = await client.listModels({ MaxResults: 5, NextToken: "t1" });

    expect(res.NextToken).toBe("t2");
    expect(res.ModelSummaries?.[0]?.ModelName).toBe("pump-model");
    const url = new URL(callAt(calls, 0).url);
    expect(url.origin).toBe(BASE);
    expect(url.searchParams.get("MaxResults")).toBe("5");
    expect(url.searchParams.get("NextToken")).toBe("t1");
    expect(url.hash).toBe("#X-Amz-Target=AWSLookoutEquipmentFrontendService.ListModels");
  });

  test("listDatasets omits the query string when no pagination is given", async () => {
    const { fetch, calls } = mockFetch(() => json({ DatasetSummaries: [] }));
    const client = new LookoutEquipmentClient({ fetch });

    const res = await client.listDatasets();

    expect(res.DatasetSummaries).toEqual([]);
    expect(callAt(calls, 0).url).toBe(
      `${BASE}/#X-Amz-Target=AWSLookoutEquipmentFrontendService.ListDatasets`
    );
  });

  test("deleteDataset and tagResource dispatch to their own paths", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new LookoutEquipmentClient({ fetch });

    await client.deleteDataset({ DatasetName: "plant-pumps" });
    await client.tagResource({ ResourceArn: DATASET_ARN, Tags: [{ Key: "env", Value: "prod" }] });

    expect(callAt(calls, 0).url).toBe(
      `${BASE}/#X-Amz-Target=AWSLookoutEquipmentFrontendService.DeleteDataset`
    );
    expect(callAt(calls, 1).url).toBe(
      `${BASE}/#X-Amz-Target=AWSLookoutEquipmentFrontendService.TagResource`
    );
  });

  test("startInferenceScheduler and stopInferenceScheduler round-trip", async () => {
    let status = "PENDING";
    const { fetch, calls } = mockFetch(() => {
      status = status === "PENDING" ? "RUNNING" : "STOPPED";
      return json({ InferenceSchedulerArn: SCHEDULER_ARN, Status: status });
    });
    const client = new LookoutEquipmentClient({ fetch });

    const started = await client.startInferenceScheduler({ InferenceSchedulerName: "pumps" });
    const stopped = await client.stopInferenceScheduler({ InferenceSchedulerName: "pumps" });

    expect(started.Status).toBe("RUNNING");
    expect(stopped.Status).toBe("STOPPED");
    expect(calls).toHaveLength(2);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ DatasetArn: DATASET_ARN });
    });
    const client = new LookoutEquipmentClient({ fetch, maxRetries: 2 });

    const res = await client.describeDataset({ DatasetName: "plant-pumps" });

    expect(res.DatasetArn).toBe(DATASET_ARN);
    expect(calls).toHaveLength(2);
  });

  test("throws LookoutEquipmentApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ValidationException", message: "bad name" }, 400)
    );
    const client = new LookoutEquipmentClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteModel({ ModelName: "pump-model" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(LookoutEquipmentApiError);
    const apiError = caught as LookoutEquipmentApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).message).toBe("bad name");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new LookoutEquipmentClient({ fetch, maxRetries: 1 });

    await expect(
      client.putResourcePolicy({
        ResourceArn: DATASET_ARN,
        ResourcePolicy: "{}",
        ClientToken: "tok-2",
      })
    ).rejects.toBeInstanceOf(LookoutEquipmentApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new LookoutEquipmentClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.describeLabelGroup({ LabelGroupName: "groups" })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new LookoutEquipmentClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.listTagsForResource({ ResourceArn: DATASET_ARN })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/x")).toBe(`${BASE}/x`);
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/p", { a: undefined })).toBe("/p");
    expect(appendQuery("/p", { a: "1" })).toBe("/p?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const path = String(endpoint.path);
      const url = new URL(client.buildUrl(path));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe("/");
      expect(url.hash).toBe(path.slice(1));
      expect(path).toBe(operationPath(endpoint.operationId));
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 41 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(41);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${String(e.path)}`));
    expect(keys.size).toBe(41);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(
        String(endpoint.path).startsWith("/#X-Amz-Target=AWSLookoutEquipmentFrontendService.")
      ).toBe(true);
    }
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${String(e.path)}`));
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
    expect(findTool("DescribeModel")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("DescribeModel")?.inputSchema.safeParse({ ModelName: "pump-model" }).success
    ).toBe(true);
    expect(
      findTool("DescribeModel")?.inputSchema.safeParse({ ModelName: "bad name!" }).success
    ).toBe(false);
    expect(findTool("ListModels")?.inputSchema.safeParse({ MaxResults: 5000 }).success).toBe(false);
    expect(findTool("ListModels")?.inputSchema.safeParse({ MaxResults: 10 }).success).toBe(true);
    expect(
      findTool("CreateDataset")?.inputSchema.safeParse({ DatasetName: "plant-pumps" }).success
    ).toBe(false);
    expect(
      findTool("CreateLabel")?.inputSchema.safeParse({
        LabelGroupName: "groups",
        StartTime: "2024-01-01T00:00:00Z",
        EndTime: "2024-01-01T01:00:00Z",
        Rating: "MAYBE",
        ClientToken: "tok-3",
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ DatasetName: "plant-pumps", Status: "ACTIVE" })
    );
    const client = new LookoutEquipmentClient({ fetch });

    const res = await callTool("DescribeDataset", { DatasetName: "plant-pumps" }, client);

    expect((res as { Status?: string }).Status).toBe("ACTIVE");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/#X-Amz-Target=AWSLookoutEquipmentFrontendService.DescribeDataset`
    );
    expect(call.method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new LookoutEquipmentClient({ fetch });

    await expect(callTool("DeleteLabel", { LabelGroupName: "groups" }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
