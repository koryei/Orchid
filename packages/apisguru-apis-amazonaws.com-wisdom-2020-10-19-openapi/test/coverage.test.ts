import { describe, expect, test } from "bun:test";
import { ApiError, SDK_ENDPOINTS, WisdomClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { operationSchema } from "../src/schemas";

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

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const assistantId = "8f4b2c1d-1234-4abc-9def-0123456789ab";
const knowledgeBaseId = "1a2b3c4d-5678-4abc-8def-0123456789ab";
const contentId = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
const sessionId = "9e8d7c6b-5432-4abc-9def-0123456789ab";
const assistantAssociationId = "0f1e2d3c-4b5a-4968-8776-655443322110";
const resourceArn = `arn:aws:wisdom:us-east-1:123456789012:assistant/${assistantId}`;

type Call = (input: Record<string, unknown>, options?: Record<string, unknown>) => Promise<unknown>;

/** Sample input for every operation, keyed by operationId. */
const SAMPLES: Readonly<Record<string, Record<string, unknown>>> = {
  CreateAssistant: { name: "support", type: "AGENT" },
  ListAssistants: {},
  CreateAssistantAssociation: {
    assistantId,
    association: { knowledgeBaseId },
    associationType: "KNOWLEDGE_BASE",
  },
  ListAssistantAssociations: { assistantId },
  CreateContent: { knowledgeBaseId, name: "faq", uploadId: "upload-1" },
  ListContents: { knowledgeBaseId },
  CreateKnowledgeBase: { name: "kb", knowledgeBaseType: "CUSTOM" },
  ListKnowledgeBases: {},
  CreateSession: { assistantId, name: "session" },
  DeleteAssistant: { assistantId },
  GetAssistant: { assistantId },
  DeleteAssistantAssociation: { assistantId, assistantAssociationId },
  GetAssistantAssociation: { assistantId, assistantAssociationId },
  DeleteContent: { knowledgeBaseId, contentId },
  GetContent: { knowledgeBaseId, contentId },
  UpdateContent: { knowledgeBaseId, contentId, title: "t" },
  DeleteKnowledgeBase: { knowledgeBaseId },
  GetKnowledgeBase: { knowledgeBaseId },
  GetContentSummary: { knowledgeBaseId, contentId },
  GetRecommendations: { assistantId, sessionId },
  GetSession: { assistantId, sessionId },
  ListTagsForResource: { resourceArn },
  TagResource: { resourceArn, tags: { team: "search" } },
  NotifyRecommendationsReceived: { assistantId, sessionId, recommendationIds: ["rec-1"] },
  QueryAssistant: { assistantId, queryText: "reset" },
  RemoveKnowledgeBaseTemplateUri: { knowledgeBaseId },
  UpdateKnowledgeBaseTemplateUri: { knowledgeBaseId, templateUri: "https://example.test/t" },
  SearchContent: { knowledgeBaseId, searchExpression: { filters: [] } },
  SearchSessions: { assistantId, searchExpression: {} },
  StartContentUpload: { knowledgeBaseId, contentType: "text/plain" },
  UntagResource: { resourceArn, tagKeys: ["team"] },
};

/** Resolves the generated SDK method of one operation. */
function sdkMethod(client: WisdomClient, operationId: string): Call {
  const key = operationId.charAt(0).toLowerCase() + operationId.slice(1);
  const fn = (client as unknown as Record<string, Call | undefined>)[key];
  if (!fn) {
    throw new Error(`Missing SDK method for ${operationId}`);
  }
  return fn;
}

describe("every operation dispatches through the shared transport", () => {
  for (const endpoint of SDK_ENDPOINTS) {
    test(`${endpoint.operationId} calls ${endpoint.method} ${endpoint.path}`, async () => {
      const { fetch, calls } = mockFetch(() => json({ ok: true }));
      const client = new WisdomClient({ fetch });
      const result = await sdkMethod(client, endpoint.operationId)(
        SAMPLES[endpoint.operationId] ?? {}
      );
      expect(result).toEqual({ ok: true });
      expect(calls).toHaveLength(1);
      expect(calls[0]?.method).toBe(endpoint.method);
      const url = new URL(calls[0]?.url ?? "");
      for (const match of endpoint.path.matchAll(/\{([^}]+)\}/g)) {
        expect(url.pathname).not.toContain(`{${match[1]}}`);
      }
      if (endpoint.path.includes("#")) {
        expect(url.hash.length).toBeGreaterThan(0);
      }
    });
  }
});

describe("request shape details", () => {
  test("a read operation never sends a body", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: {} }));
    const client = new WisdomClient({ fetch });
    await client.listTagsForResource({ resourceArn });
    expect(calls[0]?.body).toBeNull();
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
  });

  test("a write operation sends the remaining fields as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ content: {} }));
    const client = new WisdomClient({ fetch });
    await client.createContent({
      knowledgeBaseId,
      name: "faq",
      uploadId: "upload-1",
      title: "FAQ",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/knowledgeBases/${knowledgeBaseId}/contents`
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "faq",
      uploadId: "upload-1",
      title: "FAQ",
    });
  });

  test("array query values repeat the parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new WisdomClient({ fetch });
    await client.untagResource({ resourceArn, tagKeys: ["a", "b", "c"] });
    expect(new URL(calls[0]?.url ?? "").searchParams.getAll("tagKeys")).toEqual(["a", "b", "c"]);
  });

  test("empty optional values are dropped from the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ assistantSummaries: [] }));
    const client = new WisdomClient({ fetch });
    await client.listAssistants({ maxResults: undefined, nextToken: undefined });
    expect(new URL(calls[0]?.url ?? "").search).toBe("");
  });

  test("an oversized query value is refused before the request", async () => {
    const { fetch, calls } = mockFetch(() => json({ assistantSummaries: [] }));
    const client = new WisdomClient({ fetch });
    await expect(client.listAssistants({ nextToken: "x".repeat(5000) })).rejects.toThrow(
      "Query value too long"
    );
    expect(calls).toHaveLength(0);
  });

  test("a CRLF query value is refused before the request", async () => {
    const { fetch, calls } = mockFetch(() => json({ assistantSummaries: [] }));
    const client = new WisdomClient({ fetch });
    await expect(client.listAssistants({ nextToken: "a\r\nb" })).rejects.toThrow(
      "Invalid control character in query value"
    );
    expect(calls).toHaveLength(0);
  });

  test("an oversized body string is refused before the request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new WisdomClient({ fetch });
    await expect(
      client.createAssistant({ name: "x".repeat(70_000), type: "AGENT" })
    ).rejects.toThrow("Payload string too long");
    expect(calls).toHaveLength(0);
  });

  test("a deeply nested body is refused before the request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new WisdomClient({ fetch });
    let nested: Record<string, unknown> = { a: 1 };
    for (let i = 0; i < 20; i += 1) {
      nested = { a: nested };
    }
    await expect(
      client.createAssistant({ name: "support", type: "AGENT", tags: nested as never })
    ).rejects.toThrow("nested too deeply");
    expect(calls).toHaveLength(0);
  });

  test("an invalid region is refused by the constructor", () => {
    expect(() => new WisdomClient({ region: "../evil" })).toThrow("Invalid region");
    expect(() => new WisdomClient({ region: "not a region" })).toThrow("Invalid region");
  });

  test("an invalid header name is refused", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: {} }));
    const client = new WisdomClient({ fetch, headers: { "Bad Header": "x" } });
    await expect(client.listTagsForResource({ resourceArn })).rejects.toThrow(
      "Invalid header name"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("error responses", () => {
  test("a documented 4xx surfaces status and code", async () => {
    const { fetch } = mockFetch(() => json({ __type: "ConflictException", message: "exists" }, 409));
    const client = new WisdomClient({ fetch, maxRetries: 2 });
    const error = await client
      .createKnowledgeBase({ name: "kb", knowledgeBaseType: "CUSTOM" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(409);
      expect(error.code).toBe("ConflictException");
      expect(error.body).toEqual({ __type: "ConflictException", message: "exists" });
    }
  });

  test("a 401 refreshes auth once then retries", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ __type: "UnauthorizedException" }, 401) : json({ tags: {} })
    );
    const client = new WisdomClient({
      fetch,
      maxRetries: 2,
      getAuthHeader: () => {
        refreshes += 1;
        return `Bearer ${refreshes}`;
      },
    });
    await client.listTagsForResource({ resourceArn });
    expect(refreshes).toBe(2);
    expect(calls).toHaveLength(2);
  });

  test("a 401 without retries left surfaces as ApiError", async () => {
    const { fetch, calls } = mockFetch(() => json({ __type: "UnauthorizedException" }, 401));
    const client = new WisdomClient({ fetch, maxRetries: 0 });
    await expect(client.listTagsForResource({ resourceArn })).rejects.toBeInstanceOf(ApiError);
    expect(calls).toHaveLength(1);
  });

  test("a raw text error body is preserved", async () => {
    const { fetch } = mockFetch(() => new Response("<html>bad</html>", { status: 400 }));
    const client = new WisdomClient({ fetch, maxRetries: 0 });
    const error = await client.listTagsForResource({ resourceArn }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.body).toBe("<html>bad</html>");
      expect(error.code).toBe("");
    }
  });
});

describe("MCP schemas", () => {
  test("every operation has a strict schema that rejects unknown fields", () => {
    for (const endpoint of SDK_ENDPOINTS) {
      const schema = operationSchema(endpoint);
      expect(schema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("required path parameters are enforced", () => {
    const getAssistant = SDK_ENDPOINTS.find((entry) => entry.operationId === "GetAssistant");
    if (!getAssistant) {
      throw new Error("GetAssistant endpoint missing");
    }
    const schema = operationSchema(getAssistant);
    expect(schema.safeParse({}).success).toBe(false);
    expect(schema.safeParse({ assistantId }).success).toBe(true);
    expect(schema.safeParse({ assistantId: "not-an-id" }).success).toBe(false);
  });

  test("optional query parameters are bounded", () => {
    const list = SDK_ENDPOINTS.find((entry) => entry.operationId === "ListAssistants");
    if (!list) {
      throw new Error("ListAssistants endpoint missing");
    }
    const schema = operationSchema(list);
    expect(schema.safeParse({ maxResults: 101 }).success).toBe(false);
    expect(schema.safeParse({ maxResults: 0 }).success).toBe(false);
    expect(schema.safeParse({ maxResults: 10, nextToken: "abc" }).success).toBe(true);
    expect(schema.safeParse({}).success).toBe(true);
  });

  test("body enums and formats are validated", () => {
    const upload = SDK_ENDPOINTS.find((entry) => entry.operationId === "StartContentUpload");
    const create = SDK_ENDPOINTS.find((entry) => entry.operationId === "CreateAssistant");
    if (!upload || !create) {
      throw new Error("endpoint missing");
    }
    expect(
      operationSchema(upload).safeParse({ knowledgeBaseId, contentType: "text/plain" }).success
    ).toBe(true);
    expect(
      operationSchema(upload).safeParse({ knowledgeBaseId, contentType: "image/png" }).success
    ).toBe(false);
    expect(operationSchema(create).safeParse({ name: "a", type: "AGENT" }).success).toBe(true);
    expect(operationSchema(create).safeParse({ name: "a", type: "HUMAN" }).success).toBe(false);
  });

  test("every tool reports schema failures without a request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new WisdomClient({ fetch }));
    for (const tool of MCP_TOOLS) {
      const result = await server.callTool(tool.name, { unexpected: true });
      expect(result.isError).toBe(true);
    }
    expect(calls).toHaveLength(0);
  });

  test("every tool dispatches its sample input successfully", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: {} }));
    const server = createMcpServer(new WisdomClient({ fetch }));
    for (const tool of MCP_TOOLS) {
      const result = await server.callTool(tool.name, SAMPLES[tool.operationId] ?? {});
      expect(result.isError).toBeUndefined();
    }
    expect(calls).toHaveLength(MCP_TOOLS.length);
  });

  test("an empty successful body is reported as ok", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 204 }));
    const server = createMcpServer(new WisdomClient({ fetch }));
    const result = await server.callTool("delete_knowledge_base", { knowledgeBaseId });
    expect(result.content[0]?.text).toBe("ok");
  });
});
