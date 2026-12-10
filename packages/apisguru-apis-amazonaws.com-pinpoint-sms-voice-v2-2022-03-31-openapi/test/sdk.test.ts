import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  SERVICE_TARGET_PREFIX,
  SmsVoiceV2ApiError,
  SmsVoiceV2Client,
  appendQuery,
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

const BASE = "https://sms-voice.us-east-1.amazonaws.com";
const POOL_ARN = "arn:aws:sms-voice:us-east-1:123456789012:pool/pool-1234";

describe("SmsVoiceV2Client", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/#X-Amz-Target=PinpointSMSVoiceV2.DescribePools")).toBe(
      `${BASE}/#X-Amz-Target=PinpointSMSVoiceV2.DescribePools`
    );
    expect(new SmsVoiceV2Client({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://sms-voice.eu-west-1.amazonaws.com/"
    );
  });

  test("sendTextMessage POSTs JSON with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() => json({ MessageId: "msg-1" }));
    const client = new SmsVoiceV2Client({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.sendTextMessage({
      DestinationPhoneNumber: "+12065550100",
      MessageBody: "hello",
      MessageType: "TRANSACTIONAL",
    });

    expect(res["MessageId"]).toBe("msg-1");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=PinpointSMSVoiceV2.SendTextMessage`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("PinpointSMSVoiceV2.SendTextMessage");
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent["DestinationPhoneNumber"]).toBe("+12065550100");
    expect(sent["MessageBody"]).toBe("hello");
  });

  test("describePools mirrors pagination fields into the query before the fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({ Pools: [], NextToken: "tok-2" }));
    const client = new SmsVoiceV2Client({ fetch });

    const res = await client.describePools({ MaxResults: 5, NextToken: "tok-1" });

    expect(res["NextToken"]).toBe("tok-2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/?MaxResults=5&NextToken=tok-1#X-Amz-Target=PinpointSMSVoiceV2.DescribePools`);
    expect(call.headers.get("X-Amz-Target")).toBe("PinpointSMSVoiceV2.DescribePools");
  });

  test("deleteTextMessageSpendLimitOverride sends a selector with an empty body", async () => {
    const { fetch, calls } = mockFetch(() => json({ MonthlyLimit: 500 }));
    const client = new SmsVoiceV2Client({ fetch });

    const res = await client.deleteTextMessageSpendLimitOverride();

    expect(res["MonthlyLimit"]).toBe(500);
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/#X-Amz-Target=PinpointSMSVoiceV2.DeleteTextMessageSpendLimitOverride`
    );
    expect(call.body).toBe("{}");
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
      return json({ Tags: [{ Key: "team", Value: "platform" }] });
    });
    const client = new SmsVoiceV2Client({ fetch, maxRetries: 2 });

    const res = await client.listTagsForResource({ ResourceArn: POOL_ARN });

    expect((res["Tags"] as Array<{ Key: string }>)[0]?.Key).toBe("team");
    expect(calls).toHaveLength(2);
  });

  test("throws SmsVoiceV2ApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ValidationException", message: "bad pool id" }, 400)
    );
    const client = new SmsVoiceV2Client({ fetch });

    let caught: unknown;
    try {
      await client.deletePool({ PoolId: "nope" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(SmsVoiceV2ApiError);
    const apiError = caught as SmsVoiceV2ApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("ValidationException");
    expect((apiError.body as JsonObject)["message"]).toBe("bad pool id");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new SmsVoiceV2Client({ fetch, maxRetries: 1 });

    await expect(client.updatePool({ PoolId: "pool-1" })).rejects.toBeInstanceOf(
      SmsVoiceV2ApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/#X-Amz-Target=PinpointSMSVoiceV2.DescribePools")).toBe(
      `${BASE}/#X-Amz-Target=PinpointSMSVoiceV2.DescribePools`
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
  test("declares 43 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(43);
    expect(OPERATION_IDS).toHaveLength(43);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(43);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith(`/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.`)).toBe(true);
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
    const sendText = findTool("SendTextMessage");
    expect(sendText).toBeDefined();
    expect(sendText?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      sendText?.inputSchema.safeParse({ DestinationPhoneNumber: "+12065550100" }).success
    ).toBe(true);
    expect(
      sendText?.inputSchema.safeParse({ DestinationPhoneNumber: "not-a-number" }).success
    ).toBe(false);
    expect(findTool("DeletePool")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("DeletePool")?.inputSchema.safeParse({ PoolId: "pool-1" }).success).toBe(true);
    expect(findTool("DescribePools")?.inputSchema.safeParse({ MaxResults: 5000 }).success).toBe(
      false
    );
    expect(
      findTool("CreatePool")?.inputSchema.safeParse({
        OriginationIdentity: "pool-1",
        IsoCountryCode: "US",
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ Pools: [{ PoolId: "pool-1" }] }));
    const client = new SmsVoiceV2Client({ fetch });

    const res = await callTool("DescribePools", { MaxResults: 2 }, client);

    const pools = (res as { Pools?: Array<{ PoolId?: string }> }).Pools ?? [];
    expect(pools[0]?.PoolId).toBe("pool-1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/?MaxResults=2#X-Amz-Target=PinpointSMSVoiceV2.DescribePools`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("PinpointSMSVoiceV2.DescribePools");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SmsVoiceV2Client({ fetch });

    await expect(callTool("DeletePool", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
