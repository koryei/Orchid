import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CloudTrailDataClient,
  SDK_ENDPOINTS,
  createClient,
  type AuditEvent,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const channelArn = "arn:aws:cloudtrail:us-east-1:123456789012:channel/abc-123";
const auditEvents: AuditEvent[] = [
  { id: "event-1", eventData: "{\"eventSource\":\"my.app\"}" },
  { id: "event-2", eventData: "{\"eventSource\":\"my.app\"}", eventDataChecksum: "c2hhMjU2" },
];
const okResponse = {
  successful: [{ eventID: "ct-1", id: "event-1" }],
  failed: [{ errorCode: "InvalidData", errorMessage: "bad payload", id: "event-2" }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /PutAuditEvents#channelArn",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("CloudTrailDataClient", () => {
  test("putAuditEvents posts JSON to the regional endpoint with query params", async () => {
    const { fetch, calls } = mockFetch(() => json(okResponse));
    const client = new CloudTrailDataClient({ fetch });
    const result = await client.putAuditEvents({ channelArn, auditEvents });
    expect(result).toEqual(okResponse);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://cloudtrail-data.us-east-1.amazonaws.com");
    expect(url.pathname).toBe("/PutAuditEvents");
    expect(url.searchParams.get("channelArn")).toBe(channelArn);
    expect(url.searchParams.get("externalId")).toBeNull();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ auditEvents });
  });

  test("supports custom region, externalId and per-call SigV4 headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ successful: [], failed: [] }));
    const client = createClient({
      fetch,
      region: "eu-west-1",
      headers: { "X-Amz-Date": "20240101T000000Z" },
    });
    await client.putAuditEvents({
      channelArn,
      auditEvents: [auditEvents[0] as AuditEvent],
      externalId: "my-external-id",
      headers: { "X-Amz-Security-Token": "session-token" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://cloudtrail-data.eu-west-1.amazonaws.com");
    expect(url.searchParams.get("externalId")).toBe("my-external-id");
    expect(calls[0]?.headers.get("X-Amz-Date")).toBe("20240101T000000Z");
    expect(calls[0]?.headers.get("X-Amz-Security-Token")).toBe("session-token");
  });

  test("honours a custom baseUrl and keeps requests same-origin", () => {
    const client = new CloudTrailDataClient({ baseUrl: "https://example.test/api/" });
    const url = client.buildUrl("/PutAuditEvents#channelArn", { channelArn });
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/PutAuditEvents");
    expect(url.hash).toBe("");
    expect(url.searchParams.get("channelArn")).toBe(channelArn);
  });

  test("rejects unsupported protocols", () => {
    const client = new CloudTrailDataClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/PutAuditEvents")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(okResponse));
    const client = new CloudTrailDataClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.putAuditEvents({ channelArn, auditEvents })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("validates the auditEvents payload before sending", async () => {
    const { fetch, calls } = mockFetch(() => json(okResponse));
    const client = new CloudTrailDataClient({ fetch });
    await expect(client.putAuditEvents({ channelArn, auditEvents: [] })).rejects.toThrow(
      "auditEvents must contain between 1 and 100 entries"
    );
    await expect(client.putAuditEvents({ channelArn: "", auditEvents })).rejects.toThrow(
      "channelArn is required"
    );
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(okResponse)
    );
    const client = new CloudTrailDataClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.putAuditEvents({ channelArn, auditEvents })).resolves.toEqual(okResponse);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new CloudTrailDataClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .putAuditEvents({ channelArn, auditEvents })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("maps documented 4xx error responses without retrying", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "invalid arn" }, 482));
    const client = new CloudTrailDataClient({ fetch, maxRetries: 3 });
    const error = await client
      .putAuditEvents({ channelArn, auditEvents })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(482);
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new CloudTrailDataClient({ fetch, maxRetries: 0 });
    await expect(client.putAuditEvents({ channelArn, auditEvents })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new CloudTrailDataClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.putAuditEvents({ channelArn, auditEvents }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "POST /PutAuditEvents#channelArn",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("put_audit_events handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(okResponse));
    const tools = createMcpTools(new CloudTrailDataClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "put_audit_events");
    if (!tool) {
      throw new Error("put_audit_events tool missing");
    }
    const result = await tool.handler({ channelArn, auditEvents });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(okResponse);
    expect(calls).toHaveLength(1);
  });

  test("put_audit_events validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 480));
    const server = createMcpServer(new CloudTrailDataClient({ fetch }));
    const invalid = await server.callTool("put_audit_events", { channelArn, auditEvents: [] });
    expect(invalid.isError).toBe(true);
    const badArn = await server.callTool("put_audit_events", { channelArn: "abc", auditEvents });
    expect(badArn.isError).toBe(true);
    const failure = await server.callTool("put_audit_events", { channelArn, auditEvents });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("480:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new CloudTrailDataClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
