import { describe, expect, test } from "bun:test";
import {
  EventBridgeApiError,
  EventBridgeClient,
  DEFAULT_BASE_URL,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  SERVICE_TARGET_PREFIX,
  createClient,
  resolveSameOrigin,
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

const BASE = "https://events.us-east-1.amazonaws.com";
const BUS_ARN = "arn:aws:events:us-east-1:123456789012:event-bus/default";
const RULE_ARN = "arn:aws:events:us-east-1:123456789012:rule/nightly";

describe("EventBridgeClient", () => {
  test("defaults to the us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().endpoint).toBe(BASE);
    expect(createClient().buildUrl("/#X-Amz-Target=AWSEvents.ListRules")).toBe(
      `${BASE}/#X-Amz-Target=AWSEvents.ListRules`
    );
    expect(new EventBridgeClient({ region: "eu-west-1" }).endpoint).toBe(
      "https://events.eu-west-1.amazonaws.com"
    );
  });

  test("putEvents POSTs JSON with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() => json({ FailedEntryCount: 0, Entries: [{ EventId: "evt-1" }] }));
    const client = new EventBridgeClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.putEvents({
      Entries: [{ Source: "com.example.orders", DetailType: "OrderCreated", Detail: "{\"id\":1}" }],
    });

    expect(res.Entries?.[0]?.EventId).toBe("evt-1");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=AWSEvents.PutEvents`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("AWSEvents.PutEvents");
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.Entries).toEqual([
      { Source: "com.example.orders", DetailType: "OrderCreated", Detail: "{\"id\":1}" },
    ]);
  });

  test("putRule targets the AWSEvents selector and returns the rule ARN", async () => {
    const { fetch, calls } = mockFetch(() => json({ RuleArn: RULE_ARN }));
    const client = new EventBridgeClient({ fetch });

    const res = await client.putRule({ Name: "nightly", ScheduleExpression: "rate(1 hour)" });

    expect(res.RuleArn).toBe(RULE_ARN);
    expect(callAt(calls, 0).url).toBe(`${BASE}/#X-Amz-Target=AWSEvents.PutRule`);
    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe("AWSEvents.PutRule");
  });

  test("describeEventBus sends an empty body when no parameters are given", async () => {
    const { fetch, calls } = mockFetch(() => json({ Name: "default", Arn: BUS_ARN }));
    const client = new EventBridgeClient({ fetch });

    const res = await client.describeEventBus();

    expect(res.Arn).toBe(BUS_ARN);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=AWSEvents.DescribeEventBus`);
    expect(call.body).toBe("{}");
  });

  test("listTagsForResource round-trips the tags array", async () => {
    const { fetch, calls } = mockFetch(() => json({ Tags: [{ Key: "team", Value: "platform" }] }));
    const client = new EventBridgeClient({ fetch });

    const res = await client.listTagsForResource({ ResourceARN: RULE_ARN });

    expect(res.Tags?.[0]?.Key).toBe("team");
    expect(JSON.parse(callAt(calls, 0).body ?? "{}")).toEqual({ ResourceARN: RULE_ARN });
  });

  test("retries a 503 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ Rules: [{ Name: "nightly" }] });
    });
    const client = new EventBridgeClient({ fetch, maxRetries: 2 });

    const res = await client.listRules();

    expect(res.Rules?.[0]?.Name).toBe("nightly");
    expect(calls).toHaveLength(2);
  });

  test("throws EventBridgeApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ResourceNotFoundException", message: "no such rule" }, 400)
    );
    const client = new EventBridgeClient({ fetch });

    let caught: unknown;
    try {
      await client.describeRule({ Name: "missing" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(EventBridgeApiError);
    const apiError = caught as EventBridgeApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("ResourceNotFoundException");
    expect((apiError.body as JsonObject).message).toBe("no such rule");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new EventBridgeClient({ fetch, maxRetries: 1 });

    await expect(client.deleteRule({ Name: "nightly" })).rejects.toBeInstanceOf(EventBridgeApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new EventBridgeClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.enableRule({ Name: "nightly" })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new EventBridgeClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.disableRule({ Name: "nightly" })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/#X-Amz-Target=AWSEvents.PutEvents")).toBe(
      `${BASE}/#X-Amz-Target=AWSEvents.PutEvents`
    );
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.hash).toBe(`#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${endpoint.operationId}`);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 56 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(56);
    expect(OPERATION_IDS).toHaveLength(56);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(56);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=AWSEvents.")).toBe(true);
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
    const putRule = findTool("PutRule");
    expect(putRule).toBeDefined();
    expect(putRule?.inputSchema.safeParse({}).success).toBe(false);
    expect(putRule?.inputSchema.safeParse({ Name: "nightly" }).success).toBe(true);
    expect(putRule?.inputSchema.safeParse({ Name: "bad name!" }).success).toBe(false);
    expect(findTool("PutEvents")?.inputSchema.safeParse({ Entries: [] }).success).toBe(false);
    expect(findTool("ListRules")?.inputSchema.safeParse({ Limit: 5000 }).success).toBe(false);
    expect(findTool("DeleteRule")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ Rules: [{ Name: "nightly", Arn: RULE_ARN }] }));
    const client = new EventBridgeClient({ fetch });

    const res = await callTool("ListRules", { Limit: 2 }, client);

    const rules = (res as { Rules?: Array<{ Name?: string }> }).Rules ?? [];
    expect(rules[0]?.Name).toBe("nightly");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=AWSEvents.ListRules`);
    expect(call.method).toBe("POST");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ Limit: 2 });
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new EventBridgeClient({ fetch });

    await expect(callTool("PutTargets", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
