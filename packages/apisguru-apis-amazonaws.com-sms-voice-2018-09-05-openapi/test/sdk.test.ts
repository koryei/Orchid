import { describe, expect, test } from "bun:test";
import {
  CONFIGURATION_SETS_PATH,
  CONFIGURATION_SET_PATH,
  DEFAULT_BASE_URL,
  EVENT_DESTINATIONS_PATH,
  EVENT_DESTINATION_PATH,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  SmsVoiceApiError,
  SmsVoiceClient,
  VOICE_MESSAGE_PATH,
  createClient,
  expandPath,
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

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

function json(body: JsonObject, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const BASE = "https://sms-voice.pinpoint.us-east-1.amazonaws.com";
const SET_NAME = "my-config-set";
const DESTINATION = "my-destination";

describe("SmsVoiceClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl(CONFIGURATION_SETS_PATH)).toBe(
      `${BASE}/v1/sms-voice/configuration-sets`
    );
    expect(new SmsVoiceClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://sms-voice.pinpoint.eu-west-1.amazonaws.com/"
    );
    expect(createClient().operationPath("SendVoiceMessage")).toBe(VOICE_MESSAGE_PATH);
  });

  test("createConfigurationSet POSTs the configuration set name", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SmsVoiceClient({ fetch, headers: { "X-Amz-Date": "20180905T000000Z" } });

    const res = await client.createConfigurationSet({ ConfigurationSetName: SET_NAME });

    expect(res).toEqual({});
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/v1/sms-voice/configuration-sets`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Date")).toBe("20180905T000000Z");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ ConfigurationSetName: SET_NAME });
  });

  test("listConfigurationSets sends query parameters and parses the response", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ConfigurationSets: ["a", "b"], NextToken: "next" })
    );
    const client = new SmsVoiceClient({ fetch });

    const res = await client.listConfigurationSets({ NextToken: "abc", PageSize: "2" });

    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
    const url = new URL(call.url);
    expect(url.pathname).toBe("/v1/sms-voice/configuration-sets");
    expect(url.searchParams.get("NextToken")).toBe("abc");
    expect(url.searchParams.get("PageSize")).toBe("2");
    expect(res.ConfigurationSets).toEqual(["a", "b"]);
    expect(res.NextToken).toBe("next");
  });

  test("event destination operations expand both path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SmsVoiceClient({ fetch });

    await client.createConfigurationSetEventDestination(SET_NAME, {
      EventDestinationName: DESTINATION,
      EventDestination: { Enabled: true, MatchingEventTypes: ["ANSWERED"] },
    });
    await client.getConfigurationSetEventDestinations(SET_NAME);
    await client.updateConfigurationSetEventDestination(SET_NAME, DESTINATION, {
      EventDestination: { Enabled: false },
    });
    await client.deleteConfigurationSetEventDestination(SET_NAME, DESTINATION);

    expect(callAt(calls, 0).method).toBe("POST");
    expect(callAt(calls, 0).url).toBe(
      `${BASE}/v1/sms-voice/configuration-sets/${SET_NAME}/event-destinations`
    );
    expect(JSON.parse(callAt(calls, 0).body ?? "{}")).toEqual({
      EventDestinationName: DESTINATION,
      EventDestination: { Enabled: true, MatchingEventTypes: ["ANSWERED"] },
    });
    expect(callAt(calls, 1).method).toBe("GET");
    expect(callAt(calls, 1).url).toBe(
      `${BASE}/v1/sms-voice/configuration-sets/${SET_NAME}/event-destinations`
    );
    expect(callAt(calls, 2).method).toBe("PUT");
    expect(callAt(calls, 2).url).toBe(
      `${BASE}/v1/sms-voice/configuration-sets/${SET_NAME}/event-destinations/${DESTINATION}`
    );
    expect(callAt(calls, 3).method).toBe("DELETE");
    expect(callAt(calls, 3).url).toBe(
      `${BASE}/v1/sms-voice/configuration-sets/${SET_NAME}/event-destinations/${DESTINATION}`
    );
  });

  test("deleteConfigurationSet DELETEs the configuration set path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    await new SmsVoiceClient({ fetch }).deleteConfigurationSet(SET_NAME);

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/v1/sms-voice/configuration-sets/${SET_NAME}`);
  });

  test("sendVoiceMessage posts the message and returns the message id", async () => {
    const { fetch, calls } = mockFetch(() => json({ MessageId: "msg-1" }));
    const client = new SmsVoiceClient({ fetch });

    const res = await client.sendVoiceMessage({
      DestinationPhoneNumber: "+15555550100",
      OriginationPhoneNumber: "+15555550101",
      Content: { PlainTextMessage: { Text: "hello", LanguageCode: "en-US", VoiceId: "Joanna" } },
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/v1/sms-voice/voice/message`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.DestinationPhoneNumber).toBe("+15555550100");
    expect(sent.Content).toEqual({
      PlainTextMessage: { Text: "hello", LanguageCode: "en-US", VoiceId: "Joanna" },
    });
    expect(res.MessageId).toBe("msg-1");
  });

  test("retries a 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({});
    });

    await new SmsVoiceClient({ fetch, maxRetries: 2 }).createConfigurationSet({
      ConfigurationSetName: SET_NAME,
    });

    expect(calls).toHaveLength(2);
  });

  test("throws SmsVoiceApiError with the parsed body on a 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "bad request" }, 400)
    );

    let caught: unknown;
    try {
      await new SmsVoiceClient({ fetch }).deleteConfigurationSet(SET_NAME);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(SmsVoiceApiError);
    const apiError = caught as SmsVoiceApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).message).toBe("bad request");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));

    await expect(
      new SmsVoiceClient({ fetch, maxRetries: 1 }).deleteConfigurationSet(SET_NAME)
    ).rejects.toBeInstanceOf(SmsVoiceApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts a request that exceeds the timeout", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );

    await expect(
      new SmsVoiceClient({ fetch, timeoutMs: 1, maxRetries: 0 }).getConfigurationSetEventDestinations(
        SET_NAME
      )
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
    const client = new SmsVoiceClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.listConfigurationSets()).rejects.toThrow();
  });

  test("refuses CRLF injection, path traversal and foreign origins", () => {
    const client = createClient();
    expect(() =>
      client.listConfigurationSets({}, { headers: { "X-Evil": "a\r\nX-Injected: 1" } })
    ).toThrow(/CRLF/);
    expect(() => client.deleteConfigurationSet("../other")).toThrow(/Unsafe path parameter/);
    expect(() => client.deleteConfigurationSet("a/b")).toThrow(/Unsafe path parameter/);
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, CONFIGURATION_SETS_PATH)).toBe(
      `${BASE}/v1/sms-voice/configuration-sets`
    );
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    const params = { ConfigurationSetName: SET_NAME, EventDestinationName: DESTINATION };
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(expandPath(endpoint.path, params)));
      expect(url.origin).toBe(BASE);
      expect(url.pathname.startsWith("/v1/sms-voice/")).toBe(true);
    }
    expect(() => expandPath(CONFIGURATION_SET_PATH, {})).toThrow(/Missing required path parameter/);
    expect(expandPath(EVENT_DESTINATION_PATH, params)).toBe(
      `/v1/sms-voice/configuration-sets/${SET_NAME}/event-destinations/${DESTINATION}`
    );
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares every documented operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(8);
    expect(OPERATION_IDS).toHaveLength(8);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(8);
    const byOperation = new Map(SDK_ENDPOINTS.map((e) => [e.operationId, e]));
    expect(byOperation.get("CreateConfigurationSet")?.method).toBe("POST");
    expect(byOperation.get("ListConfigurationSets")?.method).toBe("GET");
    expect(byOperation.get("DeleteConfigurationSet")?.path).toBe(CONFIGURATION_SET_PATH);
    expect(byOperation.get("UpdateConfigurationSetEventDestination")?.method).toBe("PUT");
    expect(byOperation.get("SendVoiceMessage")?.path).toBe(VOICE_MESSAGE_PATH);
    expect(byOperation.get("GetConfigurationSetEventDestinations")?.path).toBe(
      EVENT_DESTINATIONS_PATH
    );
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
    const createSet = findTool("CreateConfigurationSet");
    expect(createSet?.inputSchema.safeParse({ ConfigurationSetName: SET_NAME }).success).toBe(true);

    const sendVoice = findTool("SendVoiceMessage");
    expect(sendVoice?.inputSchema.safeParse({}).success).toBe(true);
    expect(
      sendVoice?.inputSchema.safeParse({
        Content: { PlainTextMessage: { Text: "hi", LanguageCode: "en-US" } },
      }).success
    ).toBe(true);
    expect(sendVoice?.inputSchema.safeParse({ CallerId: 42 }).success).toBe(false);

    const deleteDestination = findTool("DeleteConfigurationSetEventDestination");
    expect(deleteDestination?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      deleteDestination?.inputSchema.safeParse({
        ConfigurationSetName: SET_NAME,
        EventDestinationName: DESTINATION,
      }).success
    ).toBe(true);

    const updateDestination = findTool("UpdateConfigurationSetEventDestination");
    expect(
      updateDestination?.inputSchema.safeParse({
        ConfigurationSetName: SET_NAME,
        EventDestinationName: DESTINATION,
        EventDestination: { MatchingEventTypes: ["NOT_AN_EVENT"] },
      }).success
    ).toBe(false);

    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handlers execute the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch((call) =>
      call.url.endsWith("/voice/message") ? json({ MessageId: "msg-9" }) : json({})
    );
    const client = new SmsVoiceClient({ fetch });

    const sent = await callTool(
      "SendVoiceMessage",
      { DestinationPhoneNumber: "+15555550100", OriginationPhoneNumber: "+15555550101" },
      client
    );
    expect((sent as JsonObject).MessageId).toBe("msg-9");
    expect(callAt(calls, 0).url).toBe(`${BASE}/v1/sms-voice/voice/message`);

    await callTool(
      "UpdateConfigurationSetEventDestination",
      {
        ConfigurationSetName: SET_NAME,
        EventDestinationName: DESTINATION,
        EventDestination: { Enabled: true },
      },
      client
    );
    const update = callAt(calls, 1);
    expect(update.method).toBe("PUT");
    expect(update.url).toBe(
      `${BASE}/v1/sms-voice/configuration-sets/${SET_NAME}/event-destinations/${DESTINATION}`
    );
    expect(JSON.parse(update.body ?? "{}")).toEqual({ EventDestination: { Enabled: true } });
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SmsVoiceClient({ fetch });

    await expect(callTool("DeleteConfigurationSetEventDestination", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
