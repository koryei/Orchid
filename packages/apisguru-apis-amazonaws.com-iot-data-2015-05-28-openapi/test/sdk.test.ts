import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  IotDataApiError,
  IotDataClient,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  appendQuery,
  createClient,
  encodePathSegment,
  expandPath,
  resolveSameOrigin,
  sanitizeHeaderValue,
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

const BASE = "https://data-ats.iot.us-east-1.amazonaws.com";
const THING = "TemperatureSensor-01";

describe("IotDataClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/retainedMessage")).toBe(`${BASE}/retainedMessage`);
    expect(new IotDataClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://data-ats.iot.eu-west-1.amazonaws.com/"
    );
  });

  test("getThingShadow issues a GET on the thing shadow path with the shadow name", async () => {
    const { fetch, calls } = mockFetch(() => json({ payload: '{"state":{}}' }));
    const client = new IotDataClient({ fetch, headers: { Authorization: "AWS4-HMAC-SHA256 x" } });

    const res = await client.getThingShadow({ thingName: THING, name: "config" });

    expect(res.payload).toBe('{"state":{}}');
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/things/${THING}/shadow?name=config`);
    expect(call.method).toBe("GET");
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256 x");
    expect(call.body).toBeUndefined();
  });

  test("updateThingShadow POSTs the payload as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ payload: '{"state":{"reported":{}}}' }));
    const client = new IotDataClient({ fetch });

    const res = await client.updateThingShadow({
      thingName: THING,
      payload: '{"state":{"reported":{"on":true}}}',
    });

    expect(res.payload).toBe('{"state":{"reported":{}}}');
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/things/${THING}/shadow`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}") as JsonObject).toEqual({
      payload: '{"state":{"reported":{"on":true}}}',
    });
  });

  test("deleteThingShadow issues a DELETE without a body", async () => {
    const { fetch, calls } = mockFetch(() => json({ payload: "{}" }));
    const client = new IotDataClient({ fetch });

    await client.deleteThingShadow({ thingName: THING });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/things/${THING}/shadow`);
    expect(call.body).toBeUndefined();
  });

  test("listNamedShadowsForThing keeps pagination params in the query string", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ results: ["config", "ota"], nextToken: "tok-2", timestamp: 1700000000000 })
    );
    const client = new IotDataClient({ fetch });

    const res = await client.listNamedShadowsForThing({
      thingName: THING,
      nextToken: "tok-1",
      pageSize: 5,
    });

    expect(res.results).toEqual(["config", "ota"]);
    expect(res.timestamp).toBe(1700000000000);
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/api/things/shadow/ListNamedShadowsForThing/${THING}?nextToken=tok-1&pageSize=5`
    );
    expect(call.method).toBe("GET");
  });

  test("listRetainedMessages omits undefined query parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ retainedTopics: [{ topic: "a/b", payloadSize: 3, qos: 1 }], nextToken: "n" })
    );
    const client = new IotDataClient({ fetch });

    const res = await client.listRetainedMessages({ maxResults: 10 });

    expect(res.retainedTopics?.[0]?.topic).toBe("a/b");
    expect(callAt(calls, 0).url).toBe(`${BASE}/retainedMessage?maxResults=10`);
  });

  test("getRetainedMessage encodes the topic into the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ topic: "sensors/1", payload: "aGk=", qos: 0 }));
    const client = new IotDataClient({ fetch });

    const res = await client.getRetainedMessage({ topic: "sensors/1" });

    expect(res.payload).toBe("aGk=");
    expect(callAt(calls, 0).url).toBe(`${BASE}/retainedMessage/sensors%2F1`);
  });

  test("publish sends MQTT5 headers and query options", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new IotDataClient({ fetch });

    await client.publish({
      topic: "sensors/room1/temperature",
      payload: "21.5",
      qos: 1,
      retain: true,
      contentType: "text/plain",
      responseTopic: "sensors/room1/ack",
      messageExpiry: 60,
      userProperties: "W3siZGV2aWNlTmFtZSI6ImFscGhhIn1d",
      payloadFormatIndicator: "UTF8_DATA",
      correlationData: "Y29ycmVsYXRpb24=",
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(
      `${BASE}/topics/sensors%2Froom1%2Ftemperature?qos=1&retain=true&contentType=text%2Fplain&responseTopic=sensors%2Froom1%2Fack&messageExpiry=60`
    );
    expect(call.headers.get("x-amz-mqtt5-user-properties")).toBe(
      "W3siZGV2aWNlTmFtZSI6ImFscGhhIn1d"
    );
    expect(call.headers.get("x-amz-mqtt5-payload-format-indicator")).toBe("UTF8_DATA");
    expect(call.headers.get("x-amz-mqtt5-correlation-data")).toBe("Y29ycmVsYXRpb24=");
    expect(JSON.parse(call.body ?? "{}") as JsonObject).toEqual({ payload: "21.5" });
  });

  test("retries on a 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ payload: "{}" });
    });
    const client = new IotDataClient({ fetch, maxRetries: 2 });

    const res = await client.getThingShadow({ thingName: THING });

    expect(res.payload).toBe("{}");
    expect(calls).toHaveLength(2);
  });

  test("throws IotDataApiError with the parsed body on a non-retryable 404", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "No shadow exists with name: 'x'" }, 404)
    );
    const client = new IotDataClient({ fetch });

    let caught: unknown;
    try {
      await client.getThingShadow({ thingName: THING, name: "x" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(IotDataApiError);
    const apiError = caught as IotDataApiError;
    expect(apiError.status).toBe(404);
    expect(apiError.code).toBe("No shadow exists with name: 'x'");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new IotDataClient({ fetch, maxRetries: 1, baseDelayMs: 1 });

    await expect(client.listRetainedMessages()).rejects.toBeInstanceOf(IotDataApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new IotDataClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.publish({ topic: "t", payload: "p" })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new IotDataClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.deleteThingShadow({ thingName: THING })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/retainedMessage")).toBe(`${BASE}/retainedMessage`);
  });

  test("path helpers reject traversal and encode separators", () => {
    expect(encodePathSegment("sensors/1")).toBe("sensors%2F1");
    expect(() => encodePathSegment("../etc/passwd")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathSegment("%2e%2e")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathSegment("a\\b")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathSegment("")).toThrow(/Empty path parameter/);
    expect(encodePathSegment("room 1")).toBe("room%201");
    expect(expandPath("/things/{thingName}/shadow", { thingName: THING })).toBe(
      `/things/${THING}/shadow`
    );
    expect(() => expandPath("/things/{thingName}/shadow", {})).toThrow(/Missing required/);
    expect(appendQuery("/retainedMessage", { maxResults: undefined })).toBe("/retainedMessage");
    expect(appendQuery("/retainedMessage", { maxResults: 5 })).toBe("/retainedMessage?maxResults=5");
    expect(appendQuery("/x?a=1", { b: true })).toBe("/x?a=1&b=true");
    expect(sanitizeHeaderValue("ok")).toBe("ok");
    expect(() => sanitizeHeaderValue("bad\r\ninjected")).toThrow(/CRLF/);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const expanded = expandPath(endpoint.path, { thingName: THING, topic: "sensors/1" });
      const url = new URL(client.buildUrl(expanded));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 7 unique operations matching OPERATION_IDS", () => {
    expect(SDK_ENDPOINTS).toHaveLength(7);
    expect(OPERATION_IDS).toHaveLength(7);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(7);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([...OPERATION_IDS]);
    const expected = [
      "DELETE /things/{thingName}/shadow",
      "GET /things/{thingName}/shadow",
      "POST /things/{thingName}/shadow",
      "GET /retainedMessage/{topic}",
      "GET /api/things/shadow/ListNamedShadowsForThing/{thingName}",
      "GET /retainedMessage",
      "POST /topics/{topic}",
    ];
    expect([...keys].sort()).toEqual([...expected].sort());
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
    const getThingShadow = findTool("GetThingShadow");
    expect(getThingShadow).toBeDefined();
    expect(getThingShadow?.inputSchema.safeParse({}).success).toBe(false);
    expect(getThingShadow?.inputSchema.safeParse({ thingName: THING }).success).toBe(true);
    expect(getThingShadow?.inputSchema.safeParse({ thingName: "bad name" }).success).toBe(false);
    expect(findTool("UpdateThingShadow")?.inputSchema.safeParse({ thingName: THING }).success).toBe(
      false
    );
    expect(findTool("ListRetainedMessages")?.inputSchema.safeParse({ maxResults: 500 }).success).toBe(
      false
    );
    expect(findTool("Publish")?.inputSchema.safeParse({ topic: "t", qos: 2 }).success).toBe(false);
    expect(findTool("Publish")?.inputSchema.safeParse({ topic: "t", qos: 1 }).success).toBe(true);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: ["config"] }));
    const client = new IotDataClient({ fetch });

    const res = await callTool(
      "ListNamedShadowsForThing",
      { thingName: THING, pageSize: 2 },
      client
    );
    const listed = res as { results?: string[] };

    expect(listed.results).toEqual(["config"]);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/api/things/shadow/ListNamedShadowsForThing/${THING}?pageSize=2`);
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new IotDataClient({ fetch });

    await expect(callTool("GetRetainedMessage", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
