import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type EndpointKeysDTO,
  type FetchLike,
  type KnowledgebaseDTO,
  type KnowledgebasesDTO,
  type Operation,
  type WordAlterationsDTO,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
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
      body: typeof init?.body === "string" ? init.body : undefined,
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

const ALTERATIONS: WordAlterationsDTO = {
  wordAlterations: [{ alterations: ["qna", "qnamaker"] }],
};

const KB: KnowledgebaseDTO = {
  id: "9d091697-fb8c-4ed5-9ac0-35bf8273bfff",
  name: "faq-kb",
  hostName: "https://qnamaker.azurewebsites.net",
  lastChangedTimestamp: "2018-03-19T07:39:29Z",
};

const KB_LIST: KnowledgebasesDTO = { knowledgebases: [KB] };

const OPERATION: Operation = {
  operationId: "03a4f4ce-30a6-4ec6-b436-02bcdf6153e1",
  operationState: "Succeeded",
  resourceLocation: "https://westus.api.cognitive.microsoft.com/qnamaker/v4.0/knowledgebases/1",
};

const KEYS: EndpointKeysDTO = {
  primaryEndpointKey: "primary",
  secondaryEndpointKey: "secondary",
  installedVersion: "4.0.0",
  language: "en-us",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /alterations",
      "PUT /alterations",
      "GET /endpointSettings",
      "PATCH /endpointSettings",
      "GET /endpointkeys",
      "PATCH /endpointkeys/{keyType}",
      "GET /knowledgebases",
      "POST /knowledgebases/create",
      "DELETE /knowledgebases/{kbId}",
      "GET /knowledgebases/{kbId}",
      "PATCH /knowledgebases/{kbId}",
      "POST /knowledgebases/{kbId}",
      "PUT /knowledgebases/{kbId}",
      "GET /knowledgebases/{kbId}/{environment}/qna",
      "GET /operations/{operationId}",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("alterationsGet fetches alterations and sends the subscription key", async () => {
    const { fetch, calls } = mockFetch(() => json(ALTERATIONS));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const result = await client.alterationsGet();
    expect(result).toEqual(ALTERATIONS);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://azure.local");
    expect(url.pathname).toBe("/alterations");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("alterationsReplace PUTs the JSON body and tolerates 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch });
    const result = await client.alterationsReplace(ALTERATIONS);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(ALTERATIONS);
  });

  test("endpointKeysRefreshKeys encodes the key type path segment", async () => {
    const { fetch, calls } = mockFetch(() => json(KEYS));
    const client = new OrchidClient({ fetch, accessToken: "bearer-token" });
    const result = await client.endpointKeysRefreshKeys({ keyType: "SecondaryKey" });
    expect(result).toEqual(KEYS);
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/endpointkeys/SecondaryKey");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer bearer-token");
  });

  test("knowledgebaseListAll returns the collection of knowledgebases", async () => {
    const { fetch, calls } = mockFetch(() => json(KB_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.knowledgebaseListAll();
    expect(result).toEqual(KB_LIST);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/knowledgebases");
  });

  test("knowledgebaseCreate posts the body and returns the operation", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION, 202));
    const client = new OrchidClient({ fetch });
    const result = await client.knowledgebaseCreate({ name: "faq-kb", qnaList: [] });
    expect(result.operationState).toBe("Succeeded");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/knowledgebases/create");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "faq-kb", qnaList: [] });
  });

  test("knowledgebaseDownload interpolates kbId and environment", async () => {
    const payload = { qnaDocuments: [{ answer: "a", questions: ["q"] }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.knowledgebaseDownload({ kbId: "kb 1", environment: "Test" });
    expect(result).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/knowledgebases/kb%201/Test/qna");
  });

  test("knowledgebase CRUD verbs hit the kb path with the right methods", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "GET" ? json(KB) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    await client.knowledgebaseGetDetails({ kbId: "kb1" });
    await client.knowledgebasePublish({ kbId: "kb1" });
    await client.knowledgebaseReplace({ kbId: "kb1" }, { qnAList: [{ answer: "a", questions: ["q"] }] });
    await client.knowledgebaseUpdate({ kbId: "kb1" }, { update: { name: "renamed" } });
    await client.knowledgebaseDelete({ kbId: "kb1" });
    expect(calls.map((call) => call.method)).toEqual(["GET", "POST", "PUT", "PATCH", "DELETE"]);
    for (const call of calls) {
      expect(new URL(call.url).pathname).toBe("/knowledgebases/kb1");
    }
  });

  test("operationsGetDetails polls the operation resource", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsGetDetails({ operationId: "op-1" });
    expect(result).toEqual(OPERATION);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/operations/op-1");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "QuotaExceeded" } }, 429, { "Retry-After": "0" }) : json(KEYS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.endpointKeysGetKeys()).resolves.toEqual(KEYS);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceError" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.knowledgebaseListAll().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceError" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.alterationsGet()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.knowledgebaseListAll()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/knowledgebases")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient();
    expect(() => httpsClient.buildUrl("/knowledgebases")).not.toThrow();
    expect(() => httpsClient.knowledgebaseGetDetails({ kbId: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.knowledgebaseListAll({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(15);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(15);
    expect(keys).toContain("PATCH /endpointkeys/{keyType}");
    expect(keys).toContain("GET /knowledgebases/{kbId}/{environment}/qna");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("knowledgebase_get_details handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(KB));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "knowledgebase_get_details");
    if (!tool) {
      throw new Error("knowledgebase_get_details tool missing");
    }
    const result = await tool.handler({ kbId: "kb1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(KB));
    expect(calls[0]?.method).toBe("GET");
  });

  test("alterations_replace validates input and forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("alterations_replace", { wordAlterations: "nope" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const ok = await server.callTool("alterations_replace", ALTERATIONS);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("PUT");
  });

  test("reports HTTP failures with their status code and unknown tools error", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("endpoint_keys_get_keys", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(15);
  });

  test("knowledgebase_download returns serialized data for a valid environment", async () => {
    const payload = { qnaDocuments: [{ answer: "a", questions: ["q"] }] };
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(payload)).fetch }));
    const ok = await server.callTool("knowledgebase_download", { kbId: "kb1", environment: "Prod" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(payload));
    const bad = await server.callTool("knowledgebase_download", { kbId: "kb1", environment: "Staging" });
    expect(bad.isError).toBe(true);
  });

  test("operations_get_details handler polls the operation", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_get_details");
    if (!tool) {
      throw new Error("operations_get_details tool missing");
    }
    const result = await tool.handler({ operationId: "op-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OPERATION));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/operations/op-1");
  });
});
