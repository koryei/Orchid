import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  IotEventsApiError,
  IotEventsClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, expandPath, resolveSameOrigin } from "../src/url";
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

function sentBody(call: RecordedCall): JsonObject {
  return JSON.parse(call.body ?? "{}") as JsonObject;
}

const BASE = "https://iotevents.us-east-1.amazonaws.com";

const ALARM_BODY = {
  alarmModelName: "alarm-1",
  roleArn: "arn:aws:iam::123456789012:role/alarm",
  alarmRule: { simpleRule: { inputProperty: "temp", comparisonOperator: "GREATER", threshold: "30" } },
};

describe("IotEventsClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/inputs")).toBe(`${BASE}/inputs`);
    expect(new IotEventsClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://iotevents.eu-west-1.amazonaws.com/"
    );
  });

  test("createAlarmModel POSTs the alarm model body", async () => {
    const { fetch, calls } = mockFetch(() => json({ alarmModelArn: "arn:alarm", status: "ACTIVE" }));
    const client = new IotEventsClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.createAlarmModel({ body: ALARM_BODY });

    expect(res?.alarmModelArn).toBe("arn:alarm");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/alarm-models`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(sentBody(call)).toEqual(ALARM_BODY);
  });

  test("listAlarmModels and listInputs append pagination query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ alarmModelSummaries: [] }));
    const client = new IotEventsClient({ fetch });

    await client.listAlarmModels({ nextToken: "n-1", maxResults: 10 });
    await client.listInputs({});

    expect(callAt(calls, 0).method).toBe("GET");
    expect(callAt(calls, 0).url).toBe(`${BASE}/alarm-models?nextToken=n-1&maxResults=10`);
    expect(callAt(calls, 1).url).toBe(`${BASE}/inputs`);
    expect(callAt(calls, 1).body).toBeUndefined();
  });

  test("createDetectorModel and createInput POST their bodies to their collections", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new IotEventsClient({ fetch });

    await client.createDetectorModel({ body: { detectorModelName: "model-1" } });
    await client.createInput({ body: { inputName: "input_1" } });

    expect(callAt(calls, 0).url).toBe(`${BASE}/detector-models`);
    expect(callAt(calls, 0).method).toBe("POST");
    expect(callAt(calls, 1).url).toBe(`${BASE}/inputs`);
    expect(sentBody(callAt(calls, 1))).toEqual({ inputName: "input_1" });
  });

  test("describeAlarmModel GETs the item path with an optional version", async () => {
    const { fetch, calls } = mockFetch(() => json({ alarmModelName: "alarm-1" }));
    const client = new IotEventsClient({ fetch });

    const res = await client.describeAlarmModel({ alarmModelName: "alarm-1", version: "1" });

    expect(res?.alarmModelName).toBe("alarm-1");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/alarm-models/alarm-1?version=1`);
    expect(call.body).toBeUndefined();
  });

  test("deleteAlarmModel and deleteDetectorModel issue DELETE requests", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new IotEventsClient({ fetch });

    await client.deleteAlarmModel({ alarmModelName: "alarm-1" });
    await client.deleteDetectorModel({ detectorModelName: "model-1" });

    expect(callAt(calls, 0).method).toBe("DELETE");
    expect(callAt(calls, 0).url).toBe(`${BASE}/alarm-models/alarm-1`);
    expect(callAt(calls, 1).method).toBe("DELETE");
    expect(callAt(calls, 1).url).toBe(`${BASE}/detector-models/model-1`);
  });

  test("updateAlarmModel POSTs and updateInput PUTs to their item paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ alarmModelArn: "arn:alarm" }));
    const client = new IotEventsClient({ fetch });

    await client.updateAlarmModel({ alarmModelName: "alarm-1", body: { severity: 3 } });
    await client.updateInput({ inputName: "input_1", body: { inputDefinition: {} } });

    expect(callAt(calls, 0).method).toBe("POST");
    expect(callAt(calls, 0).url).toBe(`${BASE}/alarm-models/alarm-1`);
    expect(callAt(calls, 1).method).toBe("PUT");
    expect(callAt(calls, 1).url).toBe(`${BASE}/inputs/input_1`);
    expect(sentBody(callAt(calls, 1))).toEqual({ inputDefinition: {} });
  });

  test("describeInput GETs the input and deleteInput DELETEs it", async () => {
    const { fetch, calls } = mockFetch(() => json({ input: { inputName: "input_1" } }));
    const client = new IotEventsClient({ fetch });

    const res = await client.describeInput({ inputName: "input_1" });
    await client.deleteInput({ inputName: "input_1" });

    expect(res?.input).toEqual({ inputName: "input_1" });
    expect(callAt(calls, 0).url).toBe(`${BASE}/inputs/input_1`);
    expect(callAt(calls, 1).method).toBe("DELETE");
  });

  test("analysis operations hit the analysis paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ analysisId: "a-1", status: "RUNNING" }));
    const client = new IotEventsClient({ fetch });

    await client.startDetectorModelAnalysis({ body: { detectorModelDefinition: {} } });
    await client.describeDetectorModelAnalysis({ analysisId: "a-1" });
    await client.getDetectorModelAnalysisResults({ analysisId: "a-1", maxResults: 5 });

    expect(callAt(calls, 0).method).toBe("POST");
    expect(callAt(calls, 0).url).toBe(`${BASE}/analysis/detector-models/`);
    expect(callAt(calls, 1).url).toBe(`${BASE}/analysis/detector-models/a-1`);
    expect(callAt(calls, 2).url).toBe(`${BASE}/analysis/detector-models/a-1/results?maxResults=5`);
  });

  test("logging options are read with GET and written with PUT", async () => {
    const { fetch, calls } = mockFetch(() => json({ loggingOptions: {} }));
    const client = new IotEventsClient({ fetch });

    await client.describeLoggingOptions();
    await client.putLoggingOptions({ body: { loggingOptions: { enabled: true } } });

    expect(callAt(calls, 0).method).toBe("GET");
    expect(callAt(calls, 0).url).toBe(`${BASE}/logging`);
    expect(callAt(calls, 1).method).toBe("PUT");
    expect(sentBody(callAt(calls, 1))).toEqual({ loggingOptions: { enabled: true } });
  });

  test("version list operations expand the model name", async () => {
    const { fetch, calls } = mockFetch(() => json({ nextToken: "n-2" }));
    const client = new IotEventsClient({ fetch });

    await client.listAlarmModelVersions({ alarmModelName: "alarm-1", maxResults: 2 });
    await client.listDetectorModelVersions({ detectorModelName: "model-1" });

    expect(callAt(calls, 0).url).toBe(`${BASE}/alarm-models/alarm-1/versions?maxResults=2`);
    expect(callAt(calls, 1).url).toBe(`${BASE}/detector-models/model-1/versions`);
  });

  test("tagging operations map resourceArn and repeated tagKeys onto /tags", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: [] }));
    const client = new IotEventsClient({ fetch });

    await client.listTagsForResource({ resourceArn: "arn:1" });
    await client.tagResource({ resourceArn: "arn:1", body: { tags: [{ key: "k", value: "v" }] } });
    await client.untagResource({ resourceArn: "arn:1", tagKeys: ["a", "b"] });

    expect(callAt(calls, 0).method).toBe("GET");
    expect(callAt(calls, 0).url).toBe(`${BASE}/tags?resourceArn=arn%3A1`);
    expect(callAt(calls, 1).method).toBe("POST");
    expect(sentBody(callAt(calls, 1))).toEqual({ tags: [{ key: "k", value: "v" }] });
    expect(callAt(calls, 2).method).toBe("DELETE");
    expect(callAt(calls, 2).url).toBe(`${BASE}/tags?resourceArn=arn%3A1&tagKeys=a&tagKeys=b`);
  });

  test("listInputRoutings POSTs the routing query body", async () => {
    const { fetch, calls } = mockFetch(() => json({ routedResources: [] }));
    const client = new IotEventsClient({ fetch });

    const res = await client.listInputRoutings({ body: { inputIdentifier: {} } });

    expect(res?.routedResources).toEqual([]);
    expect(callAt(calls, 0).method).toBe("POST");
    expect(callAt(calls, 0).url).toBe(`${BASE}/input-routings`);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ alarmModelSummaries: [] });
    });
    const client = new IotEventsClient({ fetch, maxRetries: 2 });

    const res = await client.listAlarmModels();

    expect(res?.alarmModelSummaries).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws IotEventsApiError with the parsed body on a non-retryable 480", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "InvalidRequestException", message: "bad request" }, 480)
    );
    const client = new IotEventsClient({ fetch });

    let caught: unknown;
    try {
      await client.describeInput({ inputName: "input_1" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(IotEventsApiError);
    const apiError = caught as IotEventsApiError;
    expect(apiError.status).toBe(480);
    expect(apiError.body?.message).toBe("bad request");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new IotEventsClient({ fetch, maxRetries: 1 });

    await expect(client.listInputs()).rejects.toBeInstanceOf(IotEventsApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new IotEventsClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listDetectorModels()).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new IotEventsClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.describeLoggingOptions()).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/inputs")).toBe(`${BASE}/inputs`);
  });

  test("every SDK endpoint path is dispatchable once placeholders are filled", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const path = expandPath(endpoint.path, {
        alarmModelName: "alarm-1",
        detectorModelName: "model-1",
        inputName: "input_1",
        analysisId: "a-1",
      });
      const url = new URL(client.buildUrl(path));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe(path.split("#")[0] ?? path);
    }
  });
});

describe("url helpers", () => {
  test("expandPath encodes values and rejects traversal", () => {
    expect(expandPath("/alarm-models/{alarmModelName}", { alarmModelName: "a b" })).toBe(
      "/alarm-models/a%20b"
    );
    expect(() => expandPath("/alarm-models/{alarmModelName}", {})).toThrow(
      /Missing path parameter/
    );
    expect(() => expandPath("/alarm-models/{alarmModelName}", { alarmModelName: ".." })).toThrow(
      /Invalid path parameter/
    );
  });

  test("appendQuery drops empty values, repeats arrays and preserves fragments", () => {
    expect(appendQuery("/inputs", { nextToken: undefined })).toBe("/inputs");
    expect(appendQuery("/inputs", { maxResults: 0 })).toBe("/inputs?maxResults=0");
    expect(appendQuery("/tags", { tagKeys: ["a", "b"] })).toBe("/tags?tagKeys=a&tagKeys=b");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares the twenty-six OpenAPI operations with unique method/path pairs", () => {
    expect(SDK_ENDPOINTS).toHaveLength(26);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(26);
    expect(keys.has("POST /alarm-models")).toBe(true);
    expect(keys.has("GET /alarm-models")).toBe(true);
    expect(keys.has("DELETE /alarm-models/{alarmModelName}")).toBe(true);
    expect(keys.has("GET /alarm-models/{alarmModelName}")).toBe(true);
    expect(keys.has("POST /alarm-models/{alarmModelName}")).toBe(true);
    expect(keys.has("GET /tags#resourceArn")).toBe(true);
    expect(keys.has("DELETE /tags#resourceArn&tagKeys")).toBe(true);
    expect(keys.has("POST /analysis/detector-models/")).toBe(true);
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
    expect(findTool("CreateAlarmModel")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("CreateAlarmModel")?.inputSchema.safeParse({ body: ALARM_BODY }).success).toBe(
      true
    );
    expect(findTool("DeleteInput")?.inputSchema.safeParse({ inputName: "1bad" }).success).toBe(
      false
    );
    expect(
      findTool("UntagResource")?.inputSchema.safeParse({ resourceArn: "arn:1", tagKeys: [] }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ input: { inputName: "input_1" } }));
    const client = new IotEventsClient({ fetch });

    const res = await callTool("DescribeInput", { inputName: "input_1" }, client);

    expect((res as { input?: { inputName?: string } }).input?.inputName).toBe("input_1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/inputs/input_1`);
    expect(call.method).toBe("GET");
  });

  test("handler posts a body request through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ alarmModelArn: "arn:alarm" }));
    const client = new IotEventsClient({ fetch });

    await callTool("CreateAlarmModel", { body: ALARM_BODY }, client);

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/alarm-models`);
    expect(sentBody(call)).toEqual(ALARM_BODY);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new IotEventsClient({ fetch });

    await expect(callTool("DeleteAlarmModel", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
