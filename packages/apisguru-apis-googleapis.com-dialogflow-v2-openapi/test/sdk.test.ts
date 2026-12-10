import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_OPERATIONS, MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
    const rawBody = init?.body;
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof rawBody === "string" ? rawBody : undefined,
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

const SESSION = "projects/p1/agent/sessions/s1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(70);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(70);
    const ids = SDK_ENDPOINTS.map((entry) => entry.operationId);
    expect(new Set(ids).size).toBe(70);
    expect(keys).toContain("POST /v2/{session}:detectIntent");
    expect(keys).toContain("DELETE /v2/{parent}/agent");
    expect(keys).toContain("PATCH /v2/{name}");
  });

  test("MCP tool catalogue mirrors the SDK manifest one-to-one", () => {
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const operationKeys = MCP_OPERATIONS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
    expect(operationKeys).toEqual(sdkKeys);
  });

  test("every MCP tool has a strict Zod schema and an executable handler", () => {
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
    }
  });
});

describe("OrchidClient", () => {
  test("detectIntent posts the JSON body to the session path", async () => {
    const payload = { queryResult: { fulfillmentText: "hello" } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.call("dialogflow.projects.locations.agent.sessions.detectIntent", {
      pathParams: { session: SESSION },
      body: { queryInput: { text: { text: "hi", languageCode: "en" } } },
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`https://dialogflow.googleapis.com/v2/${SESSION}:detectIntent`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      queryInput: { text: { text: "hi", languageCode: "en" } },
    });
  });

  test("intents.list forwards query parameters and encodes the parent path", async () => {
    const { fetch, calls } = mockFetch(() => json({ intents: [] }));
    const client = createClient({ fetch });
    await client.call("dialogflow.projects.locations.agent.intents.list", {
      pathParams: { parent: "projects/p1/agent" },
      intentView: "INTENT_VIEW_FULL",
      languageCode: "en-US",
      pageSize: 25,
      pageToken: "tok",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://dialogflow.googleapis.com");
    expect(url.pathname).toBe("/v2/projects/p1/agent/intents");
    expect(url.searchParams.get("intentView")).toBe("INTENT_VIEW_FULL");
    expect(url.searchParams.get("languageCode")).toBe("en-US");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("tok");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("documents.delete sends the force query flag and no body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op1", done: true }));
    const client = new OrchidClient({ fetch });
    await client.call("dialogflow.projects.locations.knowledgeBases.documents.delete", {
      pathParams: { name: "projects/p1/knowledgeBases/kb1/documents/d1" },
      force: true,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.pathname).toBe("/v2/projects/p1/knowledgeBases/kb1/documents/d1");
    expect(url.searchParams.get("force")).toBe("true");
  });

  test("sends a bearer token and custom headers when configured", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({
      fetch,
      accessToken: "token-123",
      headers: { "X-Goog-User-Project": "p1" },
    });
    await client.call("dialogflow.projects.locations.list", { pathParams: { name: "projects/p1" } });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("X-Goog-User-Project")).toBe("p1");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nInjected: 1" } });
    await expect(
      client.call("dialogflow.projects.locations.list", { pathParams: { name: "projects/p1" } })
    ).rejects.toThrow("Invalid CRLF sequence");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ locations: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.call("dialogflow.projects.locations.list", { pathParams: { name: "projects/p1" } })
    ).resolves.toEqual({ locations: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .call("dialogflow.projects.operations.get", { pathParams: { name: "operations/op1" } })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.call("dialogflow.projects.locations.getAgent", { pathParams: { parent: "projects/p1" } })
    ).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.call("dialogflow.projects.locations.list", { pathParams: { name: "projects/p1" } })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.call("dialogflow.projects.locations.list", {
        pathParams: { name: "projects/p1" },
        signal: controller.signal,
      })
    ).rejects.toThrow("aborted");
  });

  test("rejects unknown operation ids and unsupported base URLs", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.call("dialogflow.does.not.exist")).rejects.toThrow("Unknown operationId");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v2/agents")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("tool handler executes the SDK call and serialises the response", async () => {
    const { fetch, calls } = mockFetch(() => json({ entities: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find(
      (entry) => entry.name === "projects_locations_agent_entity_types_entities_batch_create"
    );
    if (!tool) {
      throw new Error("batch entity create tool missing");
    }
    const result = await tool.handler({
      parent: "projects/p1/agent/entityTypes/et1",
      body: { entities: [] },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"entities":[]}');
    expect(calls[0]?.url).toBe(
      "https://dialogflow.googleapis.com/v2/projects/p1/agent/entityTypes/et1/entities:batchCreate"
    );
  });

  test("tool handler reports schema validation failures without calling the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("projects_locations_list", { pageSize: "not-a-number" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input for dialogflow.projects.locations.list");
    expect(calls).toHaveLength(0);
  });

  test("tool handler converts HTTP failures into tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("projects_operations_get", { name: "operations/op1" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools exposes the full catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(70);
    expect(MCP_SERVER.name).toBe("apisguru-apis-googleapis.com-dialogflow-v2-openapi");
  });
});
