import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ConnectParticipantClient,
  SDK_ENDPOINTS,
  createClient,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const connectionToken = "participant-token-abc";
const attachmentId = "attachment-1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(8);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(8);
    expect(keys).toContain("POST /participant/complete-attachment-upload#X-Amz-Bearer");
    expect(keys).toContain("POST /participant/connection#X-Amz-Bearer");
    expect(keys).toContain("POST /participant/disconnect#X-Amz-Bearer");
    expect(keys).toContain("POST /participant/attachment#X-Amz-Bearer");
    expect(keys).toContain("POST /participant/transcript#X-Amz-Bearer");
    expect(keys).toContain("POST /participant/event#X-Amz-Bearer");
    expect(keys).toContain("POST /participant/message#X-Amz-Bearer");
    expect(keys).toContain("POST /participant/start-attachment-upload#X-Amz-Bearer");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ConnectParticipantClient", () => {
  test("sendMessage posts JSON with the bearer header to the regional endpoint", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Id: "msg-1", AbsoluteTime: "2024-01-01T00:00:00.000Z" }, 201)
    );
    const client = createClient({ fetch, region: "eu-west-1" });
    const result = await client.sendMessage({
      connectionToken,
      ContentType: "text/plain",
      Content: "Hello",
      ClientToken: "token-1",
    });
    expect(result.Id).toBe("msg-1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://participant.connect.eu-west-1.amazonaws.com");
    expect(url.pathname).toBe("/participant/message");
    expect(url.hash).toBe("");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("X-Amz-Bearer")).toBe(connectionToken);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      ContentType: "text/plain",
      Content: "Hello",
      ClientToken: "token-1",
    });
  });

  test("createParticipantConnection forwards the connection type list", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        Websocket: { Url: "wss://example.test", ConnectionExpiry: "2024-01-01T00:02:00.000Z" },
        ConnectionCredentials: { ConnectionToken: "conn-token", Expiry: "2024-01-01T00:02:00.000Z" },
      })
    );
    const client = new ConnectParticipantClient({ fetch });
    const result = await client.createParticipantConnection({
      connectionToken,
      Type: ["WEBSOCKET", "CONNECTION_CREDENTIALS"],
      ConnectParticipant: true,
    });
    expect(result.Websocket?.Url).toBe("wss://example.test");
    expect(result.ConnectionCredentials?.ConnectionToken).toBe("conn-token");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      Type: ["WEBSOCKET", "CONNECTION_CREDENTIALS"],
      ConnectParticipant: true,
    });
  });

  test("getTranscript separates query parameters from body fields", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        InitialContactId: "contact-1",
        Transcript: [{ Id: "item-1", Type: "MESSAGE", Content: "hi" }],
        NextToken: "next",
      })
    );
    const client = new ConnectParticipantClient({ fetch });
    const result = await client.getTranscript({
      connectionToken,
      queryMaxResults: "10",
      queryNextToken: "cursor",
      ContactId: "contact-1",
      MaxResults: 5,
      SortOrder: "ASCENDING",
      StartPosition: { MostRecent: 1 },
    });
    expect(result.NextToken).toBe("next");
    expect(result.Transcript?.[0]?.Content).toBe("hi");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/participant/transcript");
    expect(url.searchParams.get("MaxResults")).toBe("10");
    expect(url.searchParams.get("NextToken")).toBe("cursor");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      ContactId: "contact-1",
      MaxResults: 5,
      SortOrder: "ASCENDING",
      StartPosition: { MostRecent: 1 },
    });
  });

  test("getAttachment and startAttachmentUpload round-trip pre-signed URLs", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ Url: "https://s3.test/download", UrlExpiry: "2024-01-01T00:00:00.000Z" })
        : json({
            AttachmentId: attachmentId,
            UploadMetadata: {
              Url: "https://s3.test/upload",
              UrlExpiry: "2024-01-01T00:00:00.000Z",
              HeadersToInclude: { "x-amz-acl": "bucket-owner-full-control" },
            },
          })
    );
    const client = new ConnectParticipantClient({ fetch });
    const download = await client.getAttachment({ connectionToken, AttachmentId: attachmentId });
    expect(download.Url).toBe("https://s3.test/download");
    const upload = await client.startAttachmentUpload({
      connectionToken,
      ContentType: "image/png",
      AttachmentSizeInBytes: 1024,
      AttachmentName: "picture.png",
      ClientToken: "token-2",
    });
    expect(upload.AttachmentId).toBe(attachmentId);
    expect(upload.UploadMetadata?.HeadersToInclude).toEqual({
      "x-amz-acl": "bucket-owner-full-control",
    });
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ AttachmentId: attachmentId });
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({
      ContentType: "image/png",
      AttachmentSizeInBytes: 1024,
      AttachmentName: "picture.png",
      ClientToken: "token-2",
    });
  });

  test("completeAttachmentUpload, disconnectParticipant and sendEvent post their payloads", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/event") ? json({ Id: "evt-1", AbsoluteTime: "2024-01-01T00:00:00.000Z" }) : json({})
    );
    const client = new ConnectParticipantClient({ fetch });
    await client.completeAttachmentUpload({
      connectionToken,
      AttachmentIds: [attachmentId],
      ClientToken: "token-3",
    });
    await client.disconnectParticipant({ connectionToken, ClientToken: "token-4" });
    const event = await client.sendEvent({
      connectionToken,
      ContentType: "application/vnd.amazonaws.connect.event.typing",
    });
    expect(event.Id).toBe("evt-1");
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/participant/complete-attachment-upload",
      "/participant/disconnect",
      "/participant/event",
    ]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      AttachmentIds: [attachmentId],
      ClientToken: "token-3",
    });
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ ClientToken: "token-4" });
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({
      ContentType: "application/vnd.amazonaws.connect.event.typing",
    });
  });

  test("honours a custom baseUrl and blocks non-http protocols", () => {
    const client = new ConnectParticipantClient({ baseUrl: "https://example.test/api/" });
    const url = client.buildUrl("/participant/transcript#X-Amz-Bearer", { MaxResults: "3" });
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/participant/transcript");
    expect(url.hash).toBe("");
    expect(url.searchParams.get("MaxResults")).toBe("3");
    expect(() => new ConnectParticipantClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => ConnectParticipantClient.buildPath("/participant/{id}", {})).toThrow(
      "Missing path parameter"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new ConnectParticipantClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.sendMessage({ connectionToken, ContentType: "text/plain", Content: "x" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ Id: "msg-2" })
    );
    const client = new ConnectParticipantClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.sendMessage({ connectionToken, ContentType: "text/plain", Content: "x" })
    ).resolves.toEqual({ Id: "msg-2" });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError for documented 4xx responses without retrying", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 480));
    const client = new ConnectParticipantClient({ fetch, maxRetries: 3 });
    const error = await client
      .getAttachment({ connectionToken, AttachmentId: attachmentId })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(480);
      expect(error.body).toEqual({ message: "forbidden" });
    }
    expect(calls).toHaveLength(1);
  });

  test("retries 503 and then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new ConnectParticipantClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .createParticipantConnection({ connectionToken })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(calls).toHaveLength(2);
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ConnectParticipantClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.disconnectParticipant({ connectionToken }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(8);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handlers execute the SDK calls", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/message")
        ? json({ Id: "msg-9", AbsoluteTime: "2024-01-01T00:00:00.000Z" }, 201)
        : json({ Url: "https://s3.test/download", UrlExpiry: "2024-01-01T00:00:00.000Z" })
    );
    const tools = createMcpTools(new ConnectParticipantClient({ fetch }));
    const send = tools.find((entry) => entry.name === "send_message");
    const attachment = tools.find((entry) => entry.name === "get_attachment");
    if (!send || !attachment) {
      throw new Error("MCP tools missing");
    }
    const sent = await send.handler({
      connectionToken,
      ContentType: "text/plain",
      Content: "Hello",
    });
    expect(sent.isError).toBeUndefined();
    expect(JSON.parse(sent.content[0]?.text ?? "{}")).toEqual({
      Id: "msg-9",
      AbsoluteTime: "2024-01-01T00:00:00.000Z",
    });
    const downloaded = await attachment.handler({ connectionToken, AttachmentId: attachmentId });
    expect(downloaded.isError).toBeUndefined();
    expect(JSON.parse(downloaded.content[0]?.text ?? "{}")).toEqual({
      Url: "https://s3.test/download",
      UrlExpiry: "2024-01-01T00:00:00.000Z",
    });
    expect(calls).toHaveLength(2);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "throttled" }, 482));
    const server = createMcpServer(new ConnectParticipantClient({ fetch }));
    const invalid = await server.callTool("get_attachment", { connectionToken });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_attachment", { connectionToken, AttachmentId: attachmentId });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("482:")).toBe(true);
  });

  test("get_transcript tool wires query and body fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ Transcript: [], NextToken: "cursor-2" }));
    const server = createMcpServer(new ConnectParticipantClient({ fetch }));
    const result = await server.callTool("get_transcript", {
      connectionToken,
      queryMaxResults: "20",
      ContactId: "contact-1",
      ScanDirection: "BACKWARD",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ Transcript: [], NextToken: "cursor-2" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("MaxResults")).toBe("20");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      ContactId: "contact-1",
      ScanDirection: "BACKWARD",
    });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new ConnectParticipantClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});
