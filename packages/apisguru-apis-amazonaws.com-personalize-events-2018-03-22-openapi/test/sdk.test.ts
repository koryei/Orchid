import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  PersonalizeEventsApiError,
  PersonalizeEventsClient,
  SDK_ENDPOINTS,
  createClient,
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

const BASE = "https://personalize-events.us-east-1.amazonaws.com";
const ITEMS_ARN = "arn:aws:personalize:us-east-1:123456789012:dataset/items";
const USERS_ARN = "arn:aws:personalize:us-east-1:123456789012:dataset/users";

const EVENT = {
  eventType: "click",
  sentAt: "2024-01-01T08:00:00Z",
  itemId: "item-1",
};

describe("URL and header helpers", () => {
  test("resolveSameOrigin pins requests to the configured origin", () => {
    expect(resolveSameOrigin(BASE, "/events")).toBe(`${BASE}/events`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });

  test("sanitizeHeaderValue rejects CRLF injection", () => {
    expect(sanitizeHeaderValue("20240101T000000Z")).toBe("20240101T000000Z");
    expect(() => sanitizeHeaderValue("a\r\nX-Evil: 1")).toThrow(/CRLF/);
  });
});

describe("PersonalizeEventsClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/events")).toBe(`${BASE}/events`);
    expect(new PersonalizeEventsClient({ region: "eu-west-1" }).buildUrl("/items")).toBe(
      "https://personalize-events.eu-west-1.amazonaws.com/items"
    );
  });

  test("putEvents POSTs the session payload to /events", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new PersonalizeEventsClient({ fetch, headers: { "X-Amz-Date": "20240101T000000Z" } });

    await client.putEvents({
      trackingId: "tracker-1",
      userId: "user-1",
      sessionId: "session-1",
      eventList: [EVENT],
    });

    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/events`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Date")).toBe("20240101T000000Z");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.trackingId).toBe("tracker-1");
    expect(sent.sessionId).toBe("session-1");
    expect((sent.eventList as JsonObject[])[0]?.eventType).toBe("click");
  });

  test("putItems POSTs the dataset ARN and item list to /items", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new PersonalizeEventsClient({ fetch });

    await client.putItems({ datasetArn: ITEMS_ARN, items: [{ itemId: "item-1" }] });

    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/items`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.datasetArn).toBe(ITEMS_ARN);
    expect((sent.items as JsonObject[])[0]?.itemId).toBe("item-1");
  });

  test("putUsers POSTs the dataset ARN and user list to /users", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new PersonalizeEventsClient({ fetch });

    await client.putUsers({ datasetArn: USERS_ARN, users: [{ userId: "user-1" }] });

    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/users`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.datasetArn).toBe(USERS_ARN);
    expect((sent.users as JsonObject[])[0]?.userId).toBe("user-1");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return new Response("", { status: 200 });
    });
    const client = new PersonalizeEventsClient({ fetch, maxRetries: 2 });

    await client.putItems({ datasetArn: ITEMS_ARN, items: [{ itemId: "item-1" }] });

    expect(calls).toHaveLength(2);
  });

  test("throws PersonalizeEventsApiError with the parsed error body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "InvalidInputException", message: "bad input" }, 400)
    );
    const client = new PersonalizeEventsClient({ fetch });

    let caught: unknown;
    try {
      await client.putUsers({ datasetArn: USERS_ARN, users: [{ userId: "u1" }] });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(PersonalizeEventsApiError);
    const apiError = caught as PersonalizeEventsApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("InvalidInputException");
    expect((apiError.body as JsonObject).message).toBe("bad input");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new PersonalizeEventsClient({ fetch, maxRetries: 1 });

    await expect(
      client.putEvents({ trackingId: "t", sessionId: "s", eventList: [EVENT] })
    ).rejects.toBeInstanceOf(PersonalizeEventsApiError);
    expect(calls).toHaveLength(2);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares every operation of the OpenAPI document exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(3);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys).toEqual(new Set(["POST /events", "POST /items", "POST /users"]));
    for (const endpoint of SDK_ENDPOINTS) {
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
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    const putEvents = findTool("PutEvents");
    expect(putEvents?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      putEvents?.inputSchema.safeParse({
        trackingId: "t",
        sessionId: "s",
        eventList: [EVENT],
      }).success
    ).toBe(true);
    expect(
      putEvents?.inputSchema.safeParse({
        trackingId: "t",
        sessionId: "s",
        eventList: [{ eventType: "click" }],
      }).success
    ).toBe(false);
    expect(findTool("PutItems")?.inputSchema.safeParse({ datasetArn: "not-an-arn", items: [] }).success).toBe(
      false
    );
    expect(
      findTool("PutUsers")?.inputSchema.safeParse({
        datasetArn: USERS_ARN,
        users: [{ userId: "u1" }],
      }).success
    ).toBe(true);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new PersonalizeEventsClient({ fetch });

    await callTool(
      "PutEvents",
      { trackingId: "t", sessionId: "s", eventList: [EVENT] },
      client
    );

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/events`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new PersonalizeEventsClient({ fetch });

    await expect(callTool("PutUsers", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
