import { describe, expect, test } from "bun:test";
import {
  ContactLensApiError,
  ContactLensClient,
  DEFAULT_BASE_URL,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
  type ListRealtimeContactAnalysisSegmentsResponse,
} from "../src/client";
import { appendQuery } from "../src/query";
import { resolveSameOrigin } from "../src/url";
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

const BASE = "https://contact-lens.us-east-1.amazonaws.com";
const SEGMENTS_PATH = "/realtime-contact-analysis/analysis-segments";
const INSTANCE_ID = "12345678-1234-1234-1234-123456789012";
const CONTACT_ID = "87654321-4321-4321-4321-210987654321";

const SEGMENTS_RESPONSE: ListRealtimeContactAnalysisSegmentsResponse = {
  Segments: [
    {
      Transcript: {
        Id: "t-1",
        ParticipantId: "p-1",
        ParticipantRole: "CUSTOMER",
        Content: "I need help with my bill",
        BeginOffsetMillis: 0,
        EndOffsetMillis: 3200,
        Sentiment: "NEGATIVE",
        IssuesDetected: [{ CharacterOffsets: { BeginOffsetChar: 0, EndOffsetChar: 27 } }],
      },
      Categories: {
        MatchedCategories: ["Billing"],
        MatchedDetails: {
          Billing: { PointsOfInterest: [{ BeginOffsetMillis: 0, EndOffsetMillis: 3200 }] },
        },
      },
    },
  ],
  NextToken: "next-page",
};

describe("ContactLensClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl(SEGMENTS_PATH)).toBe(`${BASE}${SEGMENTS_PATH}`);
    expect(new ContactLensClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://contact-lens.eu-west-1.amazonaws.com/"
    );
  });

  test("listRealtimeContactAnalysisSegments POSTs JSON to the documented path", async () => {
    const { fetch, calls } = mockFetch(() => json(SEGMENTS_RESPONSE));
    const client = new ContactLensClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.listRealtimeContactAnalysisSegments({
      InstanceId: INSTANCE_ID,
      ContactId: CONTACT_ID,
    });

    expect(res.Segments).toHaveLength(1);
    expect(res.Segments[0]?.Transcript?.Sentiment).toBe("NEGATIVE");
    expect(res.NextToken).toBe("next-page");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}${SEGMENTS_PATH}`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.InstanceId).toBe(INSTANCE_ID);
    expect(sent.ContactId).toBe(CONTACT_ID);
  });

  test("keeps pagination parameters in both the body and the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ Segments: [] }));
    const client = new ContactLensClient({ fetch });

    await client.listRealtimeContactAnalysisSegments({
      InstanceId: INSTANCE_ID,
      ContactId: CONTACT_ID,
      MaxResults: 25,
      NextToken: "tok-1",
    });

    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}${SEGMENTS_PATH}?MaxResults=25&NextToken=tok-1`
    );
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.MaxResults).toBe(25);
    expect(sent.NextToken).toBe("tok-1");
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery(SEGMENTS_PATH, { a: undefined })).toBe(SEGMENTS_PATH);
    expect(appendQuery(SEGMENTS_PATH, { a: "1" })).toBe(`${SEGMENTS_PATH}?a=1`);
    expect(appendQuery("/x?y=0#frag", { a: "1" })).toBe("/x?y=0&a=1#frag");
  });

  test("retries on a 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json(SEGMENTS_RESPONSE);
    });
    const client = new ContactLensClient({ fetch, maxRetries: 2 });

    const res = await client.listRealtimeContactAnalysisSegments({
      InstanceId: INSTANCE_ID,
      ContactId: CONTACT_ID,
    });

    expect(res.NextToken).toBe("next-page");
    expect(calls).toHaveLength(2);
  });

  test("throws ContactLensApiError with the documented code on a 482", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "contact not found" }, 482)
    );
    const client = new ContactLensClient({ fetch });

    let caught: unknown;
    try {
      await client.listRealtimeContactAnalysisSegments({
        InstanceId: INSTANCE_ID,
        ContactId: CONTACT_ID,
      });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ContactLensApiError);
    const apiError = caught as ContactLensApiError;
    expect(apiError.status).toBe(482);
    expect(apiError.code).toBe("ResourceNotFoundException");
    expect((apiError.body as JsonObject).message).toBe("contact not found");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new ContactLensClient({ fetch, maxRetries: 1 });

    await expect(
      client.listRealtimeContactAnalysisSegments({
        InstanceId: INSTANCE_ID,
        ContactId: CONTACT_ID,
      })
    ).rejects.toBeInstanceOf(ContactLensApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ContactLensClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.listRealtimeContactAnalysisSegments({
        InstanceId: INSTANCE_ID,
        ContactId: CONTACT_ID,
      })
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
    const client = new ContactLensClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(
      client.listRealtimeContactAnalysisSegments({
        InstanceId: INSTANCE_ID,
        ContactId: CONTACT_ID,
      })
    ).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, SEGMENTS_PATH)).toBe(`${BASE}${SEGMENTS_PATH}`);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe(SEGMENTS_PATH);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares the single documented POST operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(1);
    expect(OPERATION_IDS).toHaveLength(1);
    const [endpoint] = SDK_ENDPOINTS;
    expect(endpoint?.method).toBe("POST");
    expect(endpoint?.path).toBe(SEGMENTS_PATH);
    expect(endpoint?.operationId).toBe("ListRealtimeContactAnalysisSegments");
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
    const tool = findTool("ListRealtimeContactAnalysisSegments");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ InstanceId: "   ", ContactId: CONTACT_ID }).success
    ).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ InstanceId: INSTANCE_ID, ContactId: CONTACT_ID, MaxResults: 0 })
        .success
    ).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ InstanceId: INSTANCE_ID, ContactId: CONTACT_ID, MaxResults: 101 })
        .success
    ).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ InstanceId: INSTANCE_ID, ContactId: CONTACT_ID }).success
    ).toBe(true);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json(SEGMENTS_RESPONSE));
    const client = new ContactLensClient({ fetch });

    const res = (await callTool(
      "ListRealtimeContactAnalysisSegments",
      { InstanceId: INSTANCE_ID, ContactId: CONTACT_ID, MaxResults: 10 },
      client
    )) as ListRealtimeContactAnalysisSegmentsResponse;

    expect(res.Segments[0]?.Categories?.MatchedCategories).toEqual(["Billing"]);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}${SEGMENTS_PATH}?MaxResults=10`);
    expect(call.method).toBe("POST");
    expect(JSON.parse(call.body ?? "{}")).toMatchObject({
      InstanceId: INSTANCE_ID,
      ContactId: CONTACT_ID,
      MaxResults: 10,
    });
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ContactLensClient({ fetch });

    await expect(
      callTool("ListRealtimeContactAnalysisSegments", { InstanceId: INSTANCE_ID }, client)
    ).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
