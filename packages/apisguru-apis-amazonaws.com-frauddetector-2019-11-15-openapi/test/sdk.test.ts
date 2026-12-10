import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  FraudDetectorApiError,
  FraudDetectorClient,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  TARGET_HEADER,
  TARGET_PREFIX,
  createClient,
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

const BASE = "https://frauddetector.us-east-1.amazonaws.com";

describe("SDK_ENDPOINTS", () => {
  test("declares every operation of the OpenAPI document exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(OPERATION_IDS.length);
    expect(OPERATION_IDS.length).toBe(73);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(OPERATION_IDS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path).toBe(`/#X-Amz-Target=${TARGET_PREFIX}.${endpoint.operationId}`);
    }
  });

  test("covers representative operations from the spec", () => {
    const ids = new Set(SDK_ENDPOINTS.map((e) => e.operationId));
    for (const id of ["BatchCreateVariable", "GetEventPrediction", "UpdateVariable", "PutDetector"]) {
      expect(ids.has(id)).toBe(true);
    }
  });
});

describe("FraudDetectorClient", () => {
  test("defaults to the us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/").toString()).toBe(`${BASE}/`);
    expect(new FraudDetectorClient({ region: "eu-west-1" }).buildUrl("/").toString()).toBe(
      "https://frauddetector.eu-west-1.amazonaws.com/"
    );
  });

  test("buildUrl drops the target fragment and appends query params", () => {
    const url = createClient().buildUrl("/#X-Amz-Target=AWSHawksNestServiceFacade.GetModels", {
      maxResults: 10,
      nextToken: undefined,
    });
    expect(url.toString()).toBe(`${BASE}/?maxResults=10`);
  });

  test("buildUrl refuses foreign origins", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/SSRF blocked/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/SSRF blocked/);
  });

  test("getDetectors POSTs the JSON body with the AWS JSON 1.1 headers", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ detectors: [{ detectorId: "sample_detector", eventTypeName: "sample_event" }], nextToken: "n1" })
    );
    const client = new FraudDetectorClient({ fetch, headers: { "X-Amz-Date": "20240101T000000Z" } });

    const res = await client.getDetectors({ maxResults: 10 });

    expect(res.nextToken).toBe("n1");
    expect(res.detectors?.[0]?.detectorId).toBe("sample_detector");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/?maxResults=10`);
    expect(call.method).toBe("POST");
    expect(call.headers.get(TARGET_HEADER)).toBe(`${TARGET_PREFIX}.GetDetectors`);
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call.headers.get("X-Amz-Date")).toBe("20240101T000000Z");
    expect(JSON.parse(call.body ?? "{}") as JsonObject).toEqual({ maxResults: 10 });
  });

  test("getEventPrediction forwards the full evaluation payload", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        modelScores: [{ scores: { "sample_model_1.0": 500 } }],
        ruleResults: [{ ruleId: "rule_1", outcomes: ["fraud"] }],
      })
    );
    const client = new FraudDetectorClient({ fetch });

    const res = await client.getEventPrediction({
      detectorId: "detector_1",
      eventId: "event_1",
      eventTypeName: "online_payment",
      entities: [{ entityType: "customer", entityId: "cust_1" }],
      eventTimestamp: "2020-01-01T00:00:00Z",
      eventVariables: { amount: "100" },
    });

    expect(res.ruleResults?.[0]?.ruleId).toBe("rule_1");
    const call = callAt(calls, 0);
    expect(call.headers.get(TARGET_HEADER)).toBe(`${TARGET_PREFIX}.GetEventPrediction`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.detectorId).toBe("detector_1");
    expect(sent.eventVariables).toEqual({ amount: "100" });
    expect(call.url).toBe(`${BASE}/`);
  });

  test("retries a 429 honouring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ kmsKey: { kmsEncryptionKeyArn: "DEFAULT" } });
    });
    const client = new FraudDetectorClient({ fetch, maxRetries: 2 });

    const res = await client.getKMSEncryptionKey();

    expect(res.kmsKey?.kmsEncryptionKeyArn).toBe("DEFAULT");
    expect(calls).toHaveLength(2);
  });

  test("throws FraudDetectorApiError with the parsed error code", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ValidationException", message: "bad input" }, 400)
    );
    const client = new FraudDetectorClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteDetector({ detectorId: "nope" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(FraudDetectorApiError);
    const apiError = caught as FraudDetectorApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("ValidationException");
    expect((apiError.body as JsonObject).message).toBe("bad input");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new FraudDetectorClient({ fetch, maxRetries: 1 });

    await expect(client.getLabels()).rejects.toBeInstanceOf(FraudDetectorApiError);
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
    const client = new FraudDetectorClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.getOutcomes()).rejects.toThrow();
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new FraudDetectorClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });

    await expect(client.getLabels()).rejects.toThrow(/CRLF/);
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
    expect(findTool("GetDetectors")?.inputSchema.safeParse({}).success).toBe(true);
    expect(findTool("GetDetectors")?.inputSchema.safeParse({ maxResults: 5 }).success).toBe(true);
    expect(findTool("GetDetectors")?.inputSchema.safeParse({ maxResults: "5" }).success).toBe(false);
    expect(findTool("DeleteDetector")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("DeleteDetector")?.inputSchema.safeParse({ detectorId: "d" }).success).toBe(true);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ outcomes: [{ name: "fraud" }] }));
    const client = new FraudDetectorClient({ fetch });

    const res = await callTool("GetOutcomes", { maxResults: 50 }, client);

    expect((res as { outcomes?: { name?: string }[] }).outcomes?.[0]?.name).toBe("fraud");
    const call = callAt(calls, 0);
    expect(call.headers.get(TARGET_HEADER)).toBe(`${TARGET_PREFIX}.GetOutcomes`);
    expect(call.url).toBe(`${BASE}/?maxResults=50`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new FraudDetectorClient({ fetch });

    await expect(callTool("DeleteDetector", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
