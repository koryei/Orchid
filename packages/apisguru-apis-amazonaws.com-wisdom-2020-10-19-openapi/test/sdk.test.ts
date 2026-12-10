import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  WisdomClient,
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

const assistantId = "8f4b2c1d-1234-4abc-9def-0123456789ab";
const knowledgeBaseId = "1a2b3c4d-5678-4abc-8def-0123456789ab";
const sessionId = "9e8d7c6b-5432-4abc-9def-0123456789ab";
const contentId = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
const resourceArn = `arn:aws:wisdom:us-east-1:123456789012:assistant/${assistantId}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "POST /assistants",
      "GET /assistants",
      "POST /assistants/{assistantId}/associations",
      "GET /assistants/{assistantId}/associations",
      "POST /knowledgeBases/{knowledgeBaseId}/contents",
      "GET /knowledgeBases/{knowledgeBaseId}/contents",
      "POST /knowledgeBases",
      "GET /knowledgeBases",
      "POST /assistants/{assistantId}/sessions",
      "DELETE /assistants/{assistantId}",
      "GET /assistants/{assistantId}",
      "DELETE /assistants/{assistantId}/associations/{assistantAssociationId}",
      "GET /assistants/{assistantId}/associations/{assistantAssociationId}",
      "DELETE /knowledgeBases/{knowledgeBaseId}/contents/{contentId}",
      "GET /knowledgeBases/{knowledgeBaseId}/contents/{contentId}",
      "POST /knowledgeBases/{knowledgeBaseId}/contents/{contentId}",
      "DELETE /knowledgeBases/{knowledgeBaseId}",
      "GET /knowledgeBases/{knowledgeBaseId}",
      "GET /knowledgeBases/{knowledgeBaseId}/contents/{contentId}/summary",
      "GET /assistants/{assistantId}/sessions/{sessionId}/recommendations",
      "GET /assistants/{assistantId}/sessions/{sessionId}",
      "GET /tags/{resourceArn}",
      "POST /tags/{resourceArn}",
      "POST /assistants/{assistantId}/sessions/{sessionId}/recommendations/notify",
      "POST /assistants/{assistantId}/query",
      "DELETE /knowledgeBases/{knowledgeBaseId}/templateUri",
      "POST /knowledgeBases/{knowledgeBaseId}/templateUri",
      "POST /knowledgeBases/{knowledgeBaseId}/search",
      "POST /assistants/{assistantId}/searchSessions",
      "POST /knowledgeBases/{knowledgeBaseId}/upload",
      "DELETE /tags/{resourceArn}#tagKeys",
    ]);
    expect(new Set(keys).size).toBe(31);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("WisdomClient", () => {
  test("createAssistant posts the JSON body to /assistants", async () => {
    const payload = { assistant: { assistantId, name: "support", status: "ACTIVE" } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new WisdomClient({ fetch });
    const result = await client.createAssistant({
      name: "support",
      type: "AGENT",
      description: "agent desktop",
      tags: { env: "test" },
    });
    expect(result.assistant?.assistantId).toBe(assistantId);
    expect(result.assistant?.status).toBe("ACTIVE");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://wisdom.us-east-1.amazonaws.com");
    expect(url.pathname).toBe("/assistants");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "support",
      type: "AGENT",
      description: "agent desktop",
      tags: { env: "test" },
    });
  });

  test("listAssistants sends pagination query parameters", async () => {
    const payload = { assistantSummaries: [{ assistantId }], nextToken: "next-1" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, region: "eu-west-1" });
    const result = await client.listAssistants({ maxResults: 10, nextToken: "token-1" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://wisdom.eu-west-1.amazonaws.com");
    expect(url.searchParams.get("maxResults")).toBe("10");
    expect(url.searchParams.get("nextToken")).toBe("token-1");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.body).toBeNull();
  });

  test("updateContent interpolates path parameters and sends the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ content: { contentId } }));
    const client = new WisdomClient({ fetch });
    const result = await client.updateContent({
      knowledgeBaseId,
      contentId,
      title: "New title",
      removeOverrideLinkOutUri: true,
    });
    expect(result.content?.contentId).toBe(contentId);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/knowledgeBases/${knowledgeBaseId}/contents/${contentId}`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      title: "New title",
      removeOverrideLinkOutUri: true,
    });
  });

  test("untagResource appends array query values on the #tagKeys path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new WisdomClient({ fetch });
    await client.untagResource({ resourceArn, tagKeys: ["team", "env"] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/tags/${encodeURIComponent(resourceArn)}`);
    expect(url.hash).toBe("#tagKeys");
    expect(url.searchParams.getAll("tagKeys")).toEqual(["team", "env"]);
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("tagResource posts tags and listTagsForResource reads them back", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({}) : json({ tags: { team: "search" } })
    );
    const client = new WisdomClient({ fetch });
    await client.tagResource({ resourceArn, tags: { team: "search" } });
    const result = await client.listTagsForResource({ resourceArn });
    expect(result.tags).toEqual({ team: "search" });
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { team: "search" } });
    expect(calls[1]?.method).toBe("GET");
  });

  test("getRecommendations forwards long-polling query parameters", async () => {
    const payload = { recommendations: [{ recommendationId: "rec-1", document: {} }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new WisdomClient({ fetch });
    const result = await client.getRecommendations({
      assistantId,
      sessionId,
      maxResults: 5,
      waitTimeSeconds: 2,
    });
    expect(result.recommendations).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/assistants/${assistantId}/sessions/${sessionId}/recommendations`);
    expect(url.searchParams.get("waitTimeSeconds")).toBe("2");
  });

  test("queryAssistant posts the query text", async () => {
    const payload = { results: [{ resultId: assistantId, document: {} }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new WisdomClient({ fetch });
    const result = await client.queryAssistant({ assistantId, queryText: "reset password" });
    expect(result.results).toHaveLength(1);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ queryText: "reset password" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/assistants/${assistantId}/query`);
  });

  test("deleteAssistant resolves to undefined on an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 204 }));
    const client = new WisdomClient({ fetch });
    await expect(client.deleteAssistant({ assistantId })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/assistants/${assistantId}`);
  });

  test("merges constructor, per-call and dynamic auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: {} }));
    const client = new WisdomClient({
      fetch,
      headers: { "X-Amz-Date": "20240101T000000Z" },
      getAuthHeader: () => "AWS4-HMAC-SHA256 Credential=test",
    });
    await client.listTagsForResource(
      { resourceArn },
      { headers: { "X-Amz-Security-Token": "session-token" } }
    );
    expect(calls[0]?.headers.get("X-Amz-Date")).toBe("20240101T000000Z");
    expect(calls[0]?.headers.get("X-Amz-Security-Token")).toBe("session-token");
    expect(calls[0]?.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256 Credential=test");
  });

  test("honours a custom baseUrl and keeps requests same-origin", () => {
    const client = new WisdomClient({ baseUrl: "https://example.test/api/" });
    const url = client.buildUrl("/assistants/{assistantId}", { assistantId }, { maxResults: 5 });
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`/api/assistants/${assistantId}`);
    expect(url.searchParams.get("maxResults")).toBe("5");
  });

  test("rejects unsupported protocols, missing and unsafe path parameters", () => {
    const client = new WisdomClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/")).toThrow("Unsupported protocol");
    const httpsClient = new WisdomClient({ baseUrl: "https://example.test" });
    expect(() => httpsClient.buildUrl("/assistants/{assistantId}", {})).toThrow(
      "Missing required path parameter"
    );
    expect(() =>
      httpsClient.buildUrl("/assistants/{assistantId}", { assistantId: "../../x" })
    ).toThrow("Unsafe path parameter");
    expect(() => httpsClient.buildUrl("/assistants/{assistantId}", { assistantId: "" })).toThrow(
      "Path parameter must not be empty"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ tags: {} }));
    const client = new WisdomClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.listTagsForResource({ resourceArn })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ tags: {} })
    );
    const client = new WisdomClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listTagsForResource({ resourceArn })).resolves.toEqual({ tags: {} });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ThrottlingException", message: "down" }, 503)
    );
    const client = new WisdomClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAssistants().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.code).toBe("ThrottlingException");
    }
    expect(calls).toHaveLength(2);
  });

  test("maps documented 4xx responses without retrying", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ResourceNotFoundException", message: "missing" }, 482)
    );
    const client = new WisdomClient({ fetch, maxRetries: 3 });
    const error = await client.getAssistant({ assistantId }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(482);
      expect(error.message).toContain("ResourceNotFoundException");
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new WisdomClient({ fetch, maxRetries: 0 });
    await expect(client.listKnowledgeBases()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new WisdomClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listAssistants({}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("create_assistant handler executes the SDK call", async () => {
    const payload = { assistant: { assistantId } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new WisdomClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "create_assistant");
    if (!tool) {
      throw new Error("create_assistant tool missing");
    }
    const result = await tool.handler({ name: "support", type: "AGENT" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
  });

  test("list_contents handler forwards pagination", async () => {
    const { fetch, calls } = mockFetch(() => json({ contentSummaries: [] }));
    const tools = createMcpTools(new WisdomClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_contents");
    if (!tool) {
      throw new Error("list_contents tool missing");
    }
    const result = await tool.handler({ knowledgeBaseId, maxResults: 5, nextToken: "abc" });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("maxResults")).toBe("5");
    expect(url.searchParams.get("nextToken")).toBe("abc");
  });

  test("delete handlers report success text", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 204 }));
    const server = createMcpServer(new WisdomClient({ fetch }));
    const removed = await server.callTool("delete_assistant", { assistantId });
    expect(removed.isError).toBeUndefined();
    expect(removed.content[0]?.text).toBe("ok");
    const untagged = await server.callTool("untag_resource", {
      resourceArn,
      tagKeys: ["team"],
    });
    expect(untagged.isError).toBeUndefined();
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ __type: "AccessDeniedException" }, 483));
    const server = createMcpServer(new WisdomClient({ fetch }));
    const invalid = await server.callTool("get_assistant", { assistantId: "abc" });
    expect(invalid.isError).toBe(true);
    const unknownField = await server.callTool("list_tags_for_resource", {
      resourceArn,
      extra: true,
    });
    expect(unknownField.isError).toBe(true);
    const failure = await server.callTool("list_tags_for_resource", { resourceArn });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("483:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(new WisdomClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(31);
    expect(server.name).toBe("apisguru-apis-amazonaws.com-wisdom-2020-10-19-openapi");
    expect(server.version).toBe("2020-10-19");
  });
});
