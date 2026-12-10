import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  MachineLearningApiError,
  MachineLearningClient,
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

const BASE = "https://machinelearning.us-east-1.amazonaws.com";
const MODEL_ID = "exampleModelId";

describe("MachineLearningClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/#X-Amz-Target=AmazonML_20141212.DescribeMLModels")).toBe(
      `${BASE}/#X-Amz-Target=AmazonML_20141212.DescribeMLModels`
    );
    expect(new MachineLearningClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://machinelearning.eu-west-1.amazonaws.com/"
    );
  });

  test("addTags POSTs JSON with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ResourceId: MODEL_ID, ResourceType: "MLModel" })
    );
    const client = new MachineLearningClient({
      fetch,
      headers: { "X-Amz-Security-Token": "session" },
    });

    const res = await client.addTags({
      Tags: [{ Key: "team", Value: "platform" }],
      ResourceId: MODEL_ID,
      ResourceType: "MLModel",
    });

    expect(res.ResourceType).toBe("MLModel");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=AmazonML_20141212.AddTags`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("AmazonML_20141212.AddTags");
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.ResourceId).toBe(MODEL_ID);
    expect(sent.Tags).toEqual([{ Key: "team", Value: "platform" }]);
  });

  test("describeMLModels keeps pagination params in the query string before the fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({ Results: [], NextToken: "tok-2" }));
    const client = new MachineLearningClient({ fetch });

    const res = await client.describeMLModels({
      FilterVariable: "Status",
      EQ: "COMPLETED",
      Limit: 5,
      NextToken: "tok-1",
    });

    expect(res.NextToken).toBe("tok-2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/?Limit=5&NextToken=tok-1#X-Amz-Target=AmazonML_20141212.DescribeMLModels`);
    expect(call.headers.get("X-Amz-Target")).toBe("AmazonML_20141212.DescribeMLModels");
  });

  test("predict forwards the observation record and endpoint", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Prediction: { predictedLabel: "yes", predictedValue: 0.9 } })
    );
    const client = new MachineLearningClient({ fetch });

    const res = await client.predict({
      MLModelId: MODEL_ID,
      Record: { age: "42", job: "engineer" },
      PredictEndpoint: "https://realtime.machinelearning.us-east-1.amazonaws.com",
    });

    expect(res.Prediction?.predictedLabel).toBe("yes");
    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    expect(sent.Record).toEqual({ age: "42", job: "engineer" });
    expect(sent.PredictEndpoint).toBe("https://realtime.machinelearning.us-east-1.amazonaws.com");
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
      return json({ MLModelId: MODEL_ID });
    });
    const client = new MachineLearningClient({ fetch, maxRetries: 2 });

    const res = await client.getMLModel({ MLModelId: MODEL_ID });

    expect(res.MLModelId).toBe(MODEL_ID);
    expect(calls).toHaveLength(2);
  });

  test("throws MachineLearningApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "InvalidInputException", message: "bad id" }, 400)
    );
    const client = new MachineLearningClient({ fetch });

    let caught: unknown;
    try {
      await client.getDataSource({ DataSourceId: "ds-1" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(MachineLearningApiError);
    const apiError = caught as MachineLearningApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("InvalidInputException");
    expect((apiError.body as JsonObject).message).toBe("bad id");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new MachineLearningClient({ fetch, maxRetries: 1 });

    await expect(client.deleteMLModel({ MLModelId: MODEL_ID })).rejects.toBeInstanceOf(
      MachineLearningApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new MachineLearningClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.deleteDataSource({ DataSourceId: "ds-1" })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/#X-Amz-Target=AmazonML_20141212.Predict")).toBe(
      `${BASE}/#X-Amz-Target=AmazonML_20141212.Predict`
    );
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.hash).toBe(`#X-Amz-Target=AmazonML_20141212.${endpoint.operationId}`);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 28 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(28);
    expect(OPERATION_IDS).toHaveLength(28);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(28);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=AmazonML_20141212.")).toBe(true);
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
    const createMLModel = findTool("CreateMLModel");
    expect(createMLModel).toBeDefined();
    expect(createMLModel?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      createMLModel?.inputSchema.safeParse({
        MLModelId: MODEL_ID,
        MLModelType: "BINARY",
        TrainingDataSourceId: "ds-1",
      }).success
    ).toBe(true);
    expect(findTool("GetMLModel")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("DescribeMLModels")?.inputSchema.safeParse({ Limit: 5000 }).success).toBe(false);
    expect(findTool("DescribeMLModels")?.inputSchema.safeParse({ Limit: 10 }).success).toBe(true);
    expect(
      findTool("AddTags")?.inputSchema.safeParse({ ResourceId: MODEL_ID, ResourceType: "Bogus" })
        .success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Results: [{ MLModelId: MODEL_ID, Status: "COMPLETED" }] })
    );
    const client = new MachineLearningClient({ fetch });

    const res = await callTool("DescribeMLModels", { Limit: 2, FilterVariable: "Status" }, client);

    const results = (res as { Results?: Array<{ MLModelId?: string }> }).Results ?? [];
    expect(results[0]?.MLModelId).toBe(MODEL_ID);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/?Limit=2#X-Amz-Target=AmazonML_20141212.DescribeMLModels`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("AmazonML_20141212.DescribeMLModels");
    expect((JSON.parse(call.body ?? "{}") as JsonObject).FilterVariable).toBe("Status");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MachineLearningClient({ fetch });

    await expect(callTool("GetEvaluation", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
