import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  IotEventsDataApiError,
  IotEventsDataClient,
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

const BASE = "https://data.iotevents.us-east-1.amazonaws.com";

const ACK_REQUEST = {
  acknowledgeActionRequests: [{ requestId: "r-1", alarmModelName: "alarm-1", keyValue: "k:1" }],
};

const DETECTOR_STATE = {
  stateName: "Running",
  variables: [{ name: "temperature", value: "42" }],
  timers: [{ name: "cooldown", seconds: 30 }],
};

describe("IotEventsDataClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/detectors")).toBe(`${BASE}/detectors`);
    expect(new IotEventsDataClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://data.iotevents.eu-west-1.amazonaws.com/"
    );
  });

  test("batchAcknowledgeAlarm POSTs the acknowledge action requests", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorEntries: null }));
    const client = new IotEventsDataClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.batchAcknowledgeAlarm(ACK_REQUEST);

    expect(res.errorEntries).toBeNull();
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/alarms/acknowledge`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(sentBody(call)).toEqual(ACK_REQUEST);
  });

  test("batchDeleteDetector POSTs the detectors to /detectors/delete", async () => {
    const { fetch, calls } = mockFetch(() => json({ batchDeleteDetectorErrorEntries: [] }));
    const client = new IotEventsDataClient({ fetch });

    const res = await client.batchDeleteDetector({
      detectors: [{ messageId: "m-1", detectorModelName: "model-1", keyValue: "device:1" }],
    });

    expect(res.batchDeleteDetectorErrorEntries).toEqual([]);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/detectors/delete`);
    expect(sentBody(call).detectors).toHaveLength(1);
  });

  test("batchDisableAlarm and batchEnableAlarm hit their own alarm paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorEntries: [] }));
    const client = new IotEventsDataClient({ fetch });

    await client.batchDisableAlarm({
      disableActionRequests: [{ requestId: "r-1", alarmModelName: "alarm-1" }],
    });
    await client.batchEnableAlarm({
      enableActionRequests: [{ requestId: "r-2", alarmModelName: "alarm-1", note: "on" }],
    });

    expect(callAt(calls, 0).url).toBe(`${BASE}/alarms/disable`);
    expect(callAt(calls, 1).url).toBe(`${BASE}/alarms/enable`);
    expect(sentBody(callAt(calls, 1)).enableActionRequests).toEqual([
      { requestId: "r-2", alarmModelName: "alarm-1", note: "on" },
    ]);
  });

  test("batchPutMessage POSTs messages to /inputs/messages", async () => {
    const { fetch, calls } = mockFetch(() => json({ BatchPutMessageErrorEntries: [] }));
    const client = new IotEventsDataClient({ fetch });

    const res = await client.batchPutMessage({
      messages: [
        {
          messageId: "m-1",
          inputName: "input-1",
          payload: "{\"a\":1}",
          timestamp: { timeInMillis: 1700 },
        },
      ],
    });

    expect(res.BatchPutMessageErrorEntries).toEqual([]);
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/inputs/messages`);
    expect(sentBody(call).messages).toHaveLength(1);
  });

  test("batchResetAlarm and batchSnoozeAlarm POST to their alarm paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorEntries: [] }));
    const client = new IotEventsDataClient({ fetch });

    await client.batchResetAlarm({
      resetActionRequests: [{ requestId: "r-1", alarmModelName: "alarm-1" }],
    });
    await client.batchSnoozeAlarm({
      snoozeActionRequests: [
        { requestId: "r-2", alarmModelName: "alarm-1", snoozeDuration: 60 },
      ],
    });

    expect(callAt(calls, 0).url).toBe(`${BASE}/alarms/reset`);
    expect(callAt(calls, 1).url).toBe(`${BASE}/alarms/snooze`);
    expect(sentBody(callAt(calls, 1)).snoozeActionRequests).toEqual([
      { requestId: "r-2", alarmModelName: "alarm-1", snoozeDuration: 60 },
    ]);
  });

  test("batchUpdateDetector POSTs detector state definitions to /detectors", async () => {
    const { fetch, calls } = mockFetch(() => json({ batchUpdateDetectorErrorEntries: [] }));
    const client = new IotEventsDataClient({ fetch });

    await client.batchUpdateDetector({
      detectors: [
        { messageId: "m-1", detectorModelName: "model-1", keyValue: "device:1", state: DETECTOR_STATE },
      ],
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/detectors`);
    expect(sentBody(call).detectors).toEqual([
      { messageId: "m-1", detectorModelName: "model-1", keyValue: "device:1", state: DETECTOR_STATE },
    ]);
  });

  test("describeAlarm GETs /alarms/{name}/keyValues/ with the key filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ alarm: { alarmModelName: "alarm-1" } }));
    const client = new IotEventsDataClient({ fetch });

    const res = await client.describeAlarm({ alarmModelName: "alarm-1", keyValue: "k:1" });

    expect(res.alarm?.alarmModelName).toBe("alarm-1");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/alarms/alarm-1/keyValues/?keyValue=k%3A1`);
    expect(call.body).toBeUndefined();
  });

  test("describeDetector GETs /detectors/{name}/keyValues/ without a query when unfiltered", async () => {
    const { fetch, calls } = mockFetch(() => json({ detector: { keyValue: "device:1" } }));
    const client = new IotEventsDataClient({ fetch });

    const res = await client.describeDetector({ detectorModelName: "model-1" });

    expect(res.detector?.keyValue).toBe("device:1");
    expect(callAt(calls, 0).url).toBe(`${BASE}/detectors/model-1/keyValues/`);
  });

  test("listAlarms GETs /alarms/{name} with pagination query", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ alarmSummaries: [{ alarmModelName: "alarm-1" }], nextToken: "n-2" })
    );
    const client = new IotEventsDataClient({ fetch });

    const res = await client.listAlarms({
      alarmModelName: "alarm-1",
      maxResults: 5,
      nextToken: "n-1",
    });

    expect(res.alarmSummaries).toHaveLength(1);
    expect(res.nextToken).toBe("n-2");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/alarms/alarm-1?nextToken=n-1&maxResults=5`);
  });

  test("listDetectors GETs /detectors/{name} with state and pagination query", async () => {
    const { fetch, calls } = mockFetch(() => json({ detectorSummaries: [] }));
    const client = new IotEventsDataClient({ fetch });

    const res = await client.listDetectors({
      detectorModelName: "model-1",
      stateName: "Running",
      maxResults: 10,
    });

    expect(res.detectorSummaries).toEqual([]);
    expect(callAt(calls, 0).url).toBe(`${BASE}/detectors/model-1?stateName=Running&maxResults=10`);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ errorEntries: [] });
    });
    const client = new IotEventsDataClient({ fetch, maxRetries: 2 });

    const res = await client.batchAcknowledgeAlarm(ACK_REQUEST);

    expect(res.errorEntries).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws IotEventsDataApiError with the parsed body on a non-retryable 480", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "InvalidRequestException", message: "bad request" }, 480)
    );
    const client = new IotEventsDataClient({ fetch });

    let caught: unknown;
    try {
      await client.listDetectors({ detectorModelName: "model-1" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(IotEventsDataApiError);
    const apiError = caught as IotEventsDataApiError;
    expect(apiError.status).toBe(480);
    expect((apiError.body as JsonObject).message).toBe("bad request");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new IotEventsDataClient({ fetch, maxRetries: 1 });

    await expect(
      client.batchUpdateDetector({
        detectors: [{ messageId: "m-1", detectorModelName: "model-1", state: DETECTOR_STATE }],
      })
    ).rejects.toBeInstanceOf(IotEventsDataApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new IotEventsDataClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listAlarms({ alarmModelName: "alarm-1" })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new IotEventsDataClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.describeAlarm({ alarmModelName: "alarm-1" })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/detectors")).toBe(`${BASE}/detectors`);
  });

  test("every SDK endpoint path is dispatchable once placeholders are filled", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const path = expandPath(endpoint.path, {
        alarmModelName: "alarm-1",
        detectorModelName: "model-1",
      });
      const url = new URL(client.buildUrl(path));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe(path);
    }
  });
});

describe("url helpers", () => {
  test("expandPath encodes values and rejects traversal", () => {
    expect(expandPath("/alarms/{alarmModelName}", { alarmModelName: "a b" })).toBe("/alarms/a%20b");
    expect(() => expandPath("/alarms/{alarmModelName}", {})).toThrow(/Missing path parameter/);
    expect(() => expandPath("/alarms/{alarmModelName}", { alarmModelName: ".." })).toThrow(
      /Invalid path parameter/
    );
  });

  test("appendQuery drops empty values and preserves fragments", () => {
    expect(appendQuery("/alarms/a", { keyValue: undefined })).toBe("/alarms/a");
    expect(appendQuery("/alarms/a", { maxResults: 0 })).toBe("/alarms/a?maxResults=0");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares the twelve OpenAPI operations with unique method/path pairs", () => {
    expect(SDK_ENDPOINTS).toHaveLength(12);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(12);
    expect(keys.has("POST /alarms/acknowledge")).toBe(true);
    expect(keys.has("POST /detectors/delete")).toBe(true);
    expect(keys.has("POST /alarms/disable")).toBe(true);
    expect(keys.has("POST /alarms/enable")).toBe(true);
    expect(keys.has("POST /inputs/messages")).toBe(true);
    expect(keys.has("POST /alarms/reset")).toBe(true);
    expect(keys.has("POST /alarms/snooze")).toBe(true);
    expect(keys.has("POST /detectors")).toBe(true);
    expect(keys.has("GET /alarms/{alarmModelName}/keyValues/")).toBe(true);
    expect(keys.has("GET /detectors/{detectorModelName}/keyValues/")).toBe(true);
    expect(keys.has("GET /alarms/{alarmModelName}")).toBe(true);
    expect(keys.has("GET /detectors/{detectorModelName}")).toBe(true);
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
    expect(findTool("BatchAcknowledgeAlarm")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("BatchAcknowledgeAlarm")?.inputSchema.safeParse(ACK_REQUEST).success).toBe(true);
    expect(
      findTool("DescribeAlarm")?.inputSchema.safeParse({ alarmModelName: "bad name!" }).success
    ).toBe(false);
    expect(
      findTool("BatchSnoozeAlarm")?.inputSchema.safeParse({
        snoozeActionRequests: [{ requestId: "r-1", alarmModelName: "a-1" }],
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ alarm: { alarmModelName: "alarm-1" } }));
    const client = new IotEventsDataClient({ fetch });

    const res = await callTool("DescribeAlarm", { alarmModelName: "alarm-1" }, client);

    expect((res as { alarm?: { alarmModelName?: string } }).alarm?.alarmModelName).toBe("alarm-1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/alarms/alarm-1/keyValues/`);
    expect(call.method).toBe("GET");
  });

  test("handler posts a batch request through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ batchUpdateDetectorErrorEntries: [] }));
    const client = new IotEventsDataClient({ fetch });

    await callTool(
      "BatchUpdateDetector",
      { detectors: [{ messageId: "m-1", detectorModelName: "model-1", state: DETECTOR_STATE }] },
      client
    );

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/detectors`);
    expect(sentBody(call).detectors).toHaveLength(1);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new IotEventsDataClient({ fetch });

    await expect(callTool("BatchPutMessage", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
