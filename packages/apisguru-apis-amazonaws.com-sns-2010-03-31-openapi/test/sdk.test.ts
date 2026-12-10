import { describe, expect, test } from "bun:test";
import {
  API_VERSION,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  SNS_ACTIONS,
  SnsApiError,
  SnsClient,
  appendParams,
  createClient,
  resolveSameOrigin,
  serializeParam,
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

function mockFetch(responder: Responder): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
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

const BASE = "https://sns.us-east-1.amazonaws.com";
const TOPIC_ARN = "arn:aws:sns:us-east-1:123456789012:orders";

describe("SnsClient", () => {
  test("defaults to the us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().origin).toBe(BASE);
    expect(new SnsClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://sns.eu-west-1.amazonaws.com/"
    );
  });

  test("createTopic sends a signed GET query request", async () => {
    const { fetch, calls } = mockFetch(() => json({ TopicArn: TOPIC_ARN }));
    const client = new SnsClient({ fetch, headers: { Authorization: "AWS4-HMAC-SHA256" } });

    const res = await client.createTopic({ Name: "orders" });

    expect(res.TopicArn).toBe(TOPIC_ARN);
    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(`${url.origin}${url.pathname}`).toBe(`${BASE}/`);
    expect(url.searchParams.get("Action")).toBe("CreateTopic");
    expect(url.searchParams.get("Version")).toBe(API_VERSION);
    expect(url.searchParams.get("Name")).toBe("orders");
    expect(call.method).toBe("GET");
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256");
  });

  test("publish forwards message and optional parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ MessageId: "msg-1" }));
    const client = new SnsClient({ fetch });

    const res = await client.publish({ TopicArn: TOPIC_ARN, Message: "hello", Subject: "hi" });

    expect(res.MessageId).toBe("msg-1");
    const url = new URL(callAt(calls, 0).url);
    expect(url.searchParams.get("Action")).toBe("Publish");
    expect(url.searchParams.get("Message")).toBe("hello");
    expect(url.searchParams.get("Subject")).toBe("hi");
    expect(url.searchParams.get("TopicArn")).toBe(TOPIC_ARN);
  });

  test("POST variant sends parameters as a form body", async () => {
    const { fetch, calls } = mockFetch(() => json({ TopicArn: TOPIC_ARN }));
    const client = new SnsClient({ fetch });

    await client.call("CreateTopic", { Name: "orders" }, "POST");

    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(call.method).toBe("POST");
    expect(url.searchParams.get("Action")).toBe("CreateTopic");
    expect(url.searchParams.get("Name")).toBeNull();
    expect(call.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    const body = new URLSearchParams(call.body ?? "");
    expect(body.get("Name")).toBe("orders");
  });

  test("listTopics omits undefined parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ Topics: [], NextToken: "tok-2" }));
    const client = new SnsClient({ fetch });

    const res = await client.listTopics({ NextToken: undefined });

    expect(res.NextToken).toBe("tok-2");
    const url = new URL(callAt(calls, 0).url);
    expect(url.searchParams.get("NextToken")).toBeNull();
    expect(url.searchParams.get("Action")).toBe("ListTopics");
  });

  test("retries on 503 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ Topics: [] });
    });
    const client = new SnsClient({ fetch, maxRetries: 2 });

    const res = await client.listTopics();

    expect(res.Topics).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws SnsApiError with the parsed body on a 400", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad input" }, 400));
    const client = new SnsClient({ fetch, maxRetries: 0 });

    let caught: unknown;
    try {
      await client.listTopics();
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(SnsApiError);
    const apiError = caught as SnsApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).message).toBe("bad input");
    expect(calls).toHaveLength(1);
  });

  test("returns raw text when the response is not JSON", async () => {
    const { fetch } = mockFetch(() => new Response("<ok/>", { status: 200 }));
    const client = new SnsClient({ fetch });

    const res: unknown = await client.listTopics();

    expect(res).toBe("<ok/>");
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/")).toBe(`${BASE}/`);
  });

  test("honours an already aborted external signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new SnsClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.listTopics()).rejects.toThrow();
  });
});

describe("serialisation helpers", () => {
  test("appendParams writes Action, Version and every defined parameter", () => {
    const params = new URLSearchParams();
    appendParams(
      params,
      { Name: "t", Tags: [{ Key: "a", Value: "b" }, { Key: "c", Value: "d" }], Empty: "" },
      "CreateTopic"
    );
    expect(params.get("Action")).toBe("CreateTopic");
    expect(params.get("Version")).toBe(API_VERSION);
    expect(params.get("Name")).toBe("t");
    expect(params.get("Empty")).toBeNull();
    expect(params.getAll("Tags")).toEqual(['{"Key":"a","Value":"b"}', '{"Key":"c","Value":"d"}']);
  });

  test("serializeParam handles scalars, lists and maps", () => {
    expect(serializeParam("x")).toEqual(["x"]);
    expect(serializeParam(3)).toEqual(["3"]);
    expect(serializeParam(true)).toEqual(["true"]);
    expect(serializeParam(["a", 1])).toEqual(["a", "1"]);
    expect(serializeParam({ k: "v" })).toEqual(['{"k":"v"}']);
    expect(serializeParam([{ k: "v" }, "w"])).toEqual(['{"k":"v"}', "w"]);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares a GET and POST operation for every Amazon SNS action", () => {
    expect(SDK_ENDPOINTS).toHaveLength(SNS_ACTIONS.length * 2);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    for (const action of SNS_ACTIONS) {
      expect(keys.has(`GET /#Action=${action}`)).toBe(true);
      expect(keys.has(`POST /#Action=${action}`)).toBe(true);
    }
    for (const endpoint of SDK_ENDPOINTS) {
      expect(["GET", "POST"]).toContain(endpoint.method);
      expect(endpoint.path.startsWith("/#Action=")).toBe(true);
      expect(endpoint.operationId).toBe(`${endpoint.method}_${endpoint.path.slice(9)}`);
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
    expect(findTool("GET_CreateTopic")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GET_CreateTopic")?.inputSchema.safeParse({ Name: "orders" }).success).toBe(
      true
    );
    expect(
      findTool("GET_CreateSMSSandboxPhoneNumber")?.inputSchema.safeParse({ PhoneNumber: "abc" })
        .success
    ).toBe(false);
    expect(
      findTool("GET_VerifySMSSandboxPhoneNumber")?.inputSchema.safeParse({
        PhoneNumber: "+15551234567",
        OneTimePassword: "12",
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ Topics: [] }));
    const client = new SnsClient({ fetch });

    const res = await callTool("GET_ListTopics", { NextToken: "tok-1" }, client);

    expect((res as JsonObject).Topics).toEqual([]);
    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(url.searchParams.get("Action")).toBe("ListTopics");
    expect(url.searchParams.get("NextToken")).toBe("tok-1");
    expect(call.method).toBe("GET");
  });

  test("POST handler dispatches the form-encoded variant", async () => {
    const { fetch, calls } = mockFetch(() => json({ MessageId: "m-1" }));
    const client = new SnsClient({ fetch });

    const res = await callTool(
      "POST_Publish",
      { TopicArn: TOPIC_ARN, Message: "hello" },
      client
    );

    expect((res as JsonObject).MessageId).toBe("m-1");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    const body = new URLSearchParams(call.body ?? "");
    expect(body.get("Message")).toBe("hello");
    expect(body.get("TopicArn")).toBe(TOPIC_ARN);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SnsClient({ fetch });

    await expect(callTool("GET_CreateTopic", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
