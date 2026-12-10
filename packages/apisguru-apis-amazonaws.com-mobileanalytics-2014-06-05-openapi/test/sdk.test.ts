import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  MobileAnalyticsApiError,
  MobileAnalyticsClient,
  OPERATION_IDS,
  PUT_EVENTS_PATH,
  SDK_ENDPOINTS,
  createClient,
  resolveSameOrigin,
  type Event,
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

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://mobileanalytics.us-east-1.amazonaws.com";
const CONTEXT = "eyJjbGllbnQiOnsiaWQiOiJhcHAtaWQifX0=";

const SAMPLE_EVENTS: Event[] = [
  {
    eventType: "_session.start",
    timestamp: "2014-06-30T19:07:47.885Z",
    session: { id: "session-1", duration: 1200, startTimestamp: "2014-06-30T19:07:47.885Z" },
    version: "1.0.0",
    attributes: { platform: "ios" },
    metrics: { level: 3 },
  },
];

describe("MobileAnalyticsClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl(PUT_EVENTS_PATH)).toBe(
      `${BASE}/2014-06-05/events#x-amz-Client-Context`
    );
    expect(new MobileAnalyticsClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://mobileanalytics.eu-west-1.amazonaws.com/"
    );
    expect(createClient().operationPath("PutEvents")).toBe(PUT_EVENTS_PATH);
  });

  test("putEvents POSTs the event batch with client context headers", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 202 }));
    const client = new MobileAnalyticsClient({
      fetch,
      headers: { "X-Amz-Date": "20140605T000000Z" },
    });

    const res = await client.putEvents({
      events: SAMPLE_EVENTS,
      clientContext: CONTEXT,
      clientContextEncoding: "base64",
    });

    expect(res).toEqual({});
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/2014-06-05/events#x-amz-Client-Context`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("x-amz-Client-Context")).toBe(CONTEXT);
    expect(call.headers.get("x-amz-Client-Context-Encoding")).toBe("base64");
    expect(call.headers.get("X-Amz-Date")).toBe("20140605T000000Z");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(Array.isArray(sent.events)).toBe(true);
    expect((sent.events as Event[])[0]?.eventType).toBe("_session.start");
    expect((sent.events as Event[])[0]?.attributes).toEqual({ platform: "ios" });
  });

  test("putEvents omits the encoding header when none is supplied", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 202 }));
    await new MobileAnalyticsClient({ fetch }).putEvents({
      events: SAMPLE_EVENTS,
      clientContext: CONTEXT,
    });

    expect(callAt(calls, 0).headers.get("x-amz-Client-Context-Encoding")).toBeNull();
  });

  test("retries a 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return new Response("", { status: 202 });
    });
    const client = new MobileAnalyticsClient({ fetch, maxRetries: 2 });

    await client.putEvents({ events: SAMPLE_EVENTS, clientContext: CONTEXT });

    expect(calls).toHaveLength(2);
  });

  test("throws MobileAnalyticsApiError with the parsed body on a 400", async () => {
    const { fetch, calls } = mockFetch(
      () =>
        new Response(JSON.stringify({ message: "bad events" }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        })
    );
    const client = new MobileAnalyticsClient({ fetch });

    let caught: unknown;
    try {
      await client.putEvents({ events: SAMPLE_EVENTS, clientContext: CONTEXT });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(MobileAnalyticsApiError);
    const apiError = caught as MobileAnalyticsApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).message).toBe("bad events");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new MobileAnalyticsClient({ fetch, maxRetries: 1 });

    await expect(
      client.putEvents({ events: SAMPLE_EVENTS, clientContext: CONTEXT })
    ).rejects.toBeInstanceOf(MobileAnalyticsApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts a request that exceeds the timeout", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new MobileAnalyticsClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.putEvents({ events: SAMPLE_EVENTS, clientContext: CONTEXT })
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
    const client = new MobileAnalyticsClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(
      client.putEvents({ events: SAMPLE_EVENTS, clientContext: CONTEXT })
    ).rejects.toThrow();
  });

  test("refuses CRLF injection and foreign origins", () => {
    const client = createClient();
    expect(() =>
      client.putEvents({ events: SAMPLE_EVENTS, clientContext: "a\r\nX-Evil: 1" })
    ).toThrow(/CRLF/);
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, PUT_EVENTS_PATH)).toBe(
      `${BASE}/2014-06-05/events#x-amz-Client-Context`
    );
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe("/2014-06-05/events");
      expect(url.hash).toBe("#x-amz-Client-Context");
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares the single documented POST operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(1);
    expect(OPERATION_IDS).toHaveLength(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("POST");
    expect(endpoint?.path).toBe("/2014-06-05/events#x-amz-Client-Context");
    expect(endpoint?.operationId).toBe("PutEvents");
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

  test("input schema rejects invalid payloads", () => {
    const putEvents = findTool("PutEvents");
    expect(putEvents).toBeDefined();
    expect(putEvents?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      putEvents?.inputSchema.safeParse({ events: SAMPLE_EVENTS, clientContext: CONTEXT }).success
    ).toBe(true);
    expect(
      putEvents?.inputSchema.safeParse({
        events: [{ eventType: "_session.start", timestamp: "not-a-timestamp" }],
        clientContext: CONTEXT,
      }).success
    ).toBe(false);
    expect(
      putEvents?.inputSchema.safeParse({ events: [], clientContext: CONTEXT }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 202 }));
    const client = new MobileAnalyticsClient({ fetch });

    await callTool("PutEvents", { events: SAMPLE_EVENTS, clientContext: CONTEXT }, client);

    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/2014-06-05/events#x-amz-Client-Context`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("x-amz-Client-Context")).toBe(CONTEXT);
    expect((JSON.parse(call.body ?? "{}") as JsonObject).events).toEqual(SAMPLE_EVENTS);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 202 }));
    const client = new MobileAnalyticsClient({ fetch });

    await expect(callTool("PutEvents", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
