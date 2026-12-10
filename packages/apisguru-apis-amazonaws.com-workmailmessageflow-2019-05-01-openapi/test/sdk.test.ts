import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  WorkMailMessageFlowApiError,
  WorkMailMessageFlowClient,
  createClient,
  encodeMessageId,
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

const BASE = "https://workmailmessageflow.us-east-1.amazonaws.com";
const MESSAGE_ID = "a1b2c3d4-0000-1111-2222-333344445555";

describe("WorkMailMessageFlowClient", () => {
  test("defaults to the us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/messages/abc")).toBe(`${BASE}/messages/abc`);
    expect(new WorkMailMessageFlowClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://workmailmessageflow.eu-west-1.amazonaws.com/"
    );
  });

  test("getRawMessageContent GETs the message path and returns the MIME content", async () => {
    const { fetch, calls } = mockFetch(() => json({ messageContent: "Subject: hi\r\n\r\nbody" }));
    const client = new WorkMailMessageFlowClient({
      fetch,
      headers: { "X-Amz-Security-Token": "session" },
    });

    const res = await client.getRawMessageContent(MESSAGE_ID);

    expect(res.messageContent).toBe("Subject: hi\r\n\r\nbody");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/messages/${MESSAGE_ID}`);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
  });

  test("getRawMessageContent wraps a bare MIME response body", async () => {
    const { fetch } = mockFetch(() => new Response("From: a@b.c\r\n\r\nhello", { status: 200 }));
    const client = new WorkMailMessageFlowClient({ fetch });

    const res = await client.getRawMessageContent(MESSAGE_ID);

    expect(res.messageContent).toContain("hello");
  });

  test("putRawMessageContent POSTs the S3 reference as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new WorkMailMessageFlowClient({ fetch });

    const res = await client.putRawMessageContent(MESSAGE_ID, {
      content: { s3Reference: { bucket: "my-bucket", key: "mail/message.mime", objectVersion: "v1" } },
    });

    expect(res).toEqual({});
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/messages/${MESSAGE_ID}`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent).toEqual({
      content: { s3Reference: { bucket: "my-bucket", key: "mail/message.mime", objectVersion: "v1" } },
    });
  });

  test("encodeMessageId rejects ids outside [a-z0-9-] and over 120 chars", () => {
    expect(encodeMessageId(MESSAGE_ID)).toBe(MESSAGE_ID);
    expect(() => encodeMessageId("ABC")).toThrow(/Invalid messageId/);
    expect(() => encodeMessageId("../etc/passwd")).toThrow(/Invalid messageId/);
    expect(() => encodeMessageId("a".repeat(121))).toThrow(/Invalid messageId/);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ messageContent: "ok" });
    });
    const client = new WorkMailMessageFlowClient({ fetch, maxRetries: 2 });

    const res = await client.getRawMessageContent(MESSAGE_ID);

    expect(res.messageContent).toBe("ok");
    expect(calls).toHaveLength(2);
  });

  test("throws WorkMailMessageFlowApiError with the parsed body on a 480 ResourceNotFound", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ResourceNotFoundException", message: "missing" }, 480)
    );
    const client = new WorkMailMessageFlowClient({ fetch });

    let caught: unknown;
    try {
      await client.getRawMessageContent(MESSAGE_ID);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(WorkMailMessageFlowApiError);
    const apiError = caught as WorkMailMessageFlowApiError;
    expect(apiError.status).toBe(480);
    expect((apiError.body as JsonObject).message).toBe("missing");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new WorkMailMessageFlowClient({ fetch, maxRetries: 1 });

    await expect(client.getRawMessageContent(MESSAGE_ID)).rejects.toBeInstanceOf(
      WorkMailMessageFlowApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new WorkMailMessageFlowClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getRawMessageContent(MESSAGE_ID)).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new WorkMailMessageFlowClient({
      fetch,
      maxRetries: 0,
      signal: controller.signal,
    });
    controller.abort();

    await expect(
      client.putRawMessageContent(MESSAGE_ID, {
        content: { s3Reference: { bucket: "b-bucket", key: "k" } },
      })
    ).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/messages/abc")).toBe(`${BASE}/messages/abc`);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const resolved = endpoint.path.replace("{messageId}", MESSAGE_ID);
      const url = new URL(client.buildUrl(resolved));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe(resolved);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 2 unique operations on the message path", () => {
    expect(SDK_ENDPOINTS).toHaveLength(2);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(2);
    expect(keys).toEqual(new Set(["GET /messages/{messageId}", "POST /messages/{messageId}"]));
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
    expect(findTool("GetRawMessageContent")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("GetRawMessageContent")?.inputSchema.safeParse({ messageId: MESSAGE_ID }).success
    ).toBe(true);
    expect(
      findTool("GetRawMessageContent")?.inputSchema.safeParse({ messageId: "BAD ID" }).success
    ).toBe(false);
    expect(
      findTool("PutRawMessageContent")?.inputSchema.safeParse({
        messageId: MESSAGE_ID,
        content: { s3Reference: { bucket: "my-bucket", key: "k" } },
      }).success
    ).toBe(true);
    expect(
      findTool("PutRawMessageContent")?.inputSchema.safeParse({
        messageId: MESSAGE_ID,
        content: { s3Reference: { bucket: "my-bucket" } },
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ messageContent: "raw mime" }));
    const client = new WorkMailMessageFlowClient({ fetch });

    const res = await callTool("GetRawMessageContent", { messageId: MESSAGE_ID }, client);

    expect((res as { messageContent: string }).messageContent).toBe("raw mime");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/messages/${MESSAGE_ID}`);
    expect(call.method).toBe("GET");
  });

  test("PutRawMessageContent handler posts through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new WorkMailMessageFlowClient({ fetch });

    await callTool(
      "PutRawMessageContent",
      { messageId: MESSAGE_ID, content: { s3Reference: { bucket: "my-bucket", key: "k" } } },
      client
    );

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      messageId: MESSAGE_ID,
      content: { s3Reference: { bucket: "my-bucket", key: "k" } },
    });
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new WorkMailMessageFlowClient({ fetch });

    await expect(callTool("GetRawMessageContent", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
