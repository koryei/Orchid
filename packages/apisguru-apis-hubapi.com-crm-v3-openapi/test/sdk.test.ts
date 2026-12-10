import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
  type CardCreateRequest,
  type CardListResponse,
  type CardResponse,
  type FetchLike,
  type IntegratorCardPayloadResponse,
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const cardBody: CardCreateRequest = {
  actions: { baseUrls: ["https://www.example.com/hubspot"] },
  display: {
    properties: [{ dataType: "STRING", label: "Pets Name", name: "pet_name" }],
  },
  fetch: {
    objectTypes: [{ name: "contacts", propertiesToSend: ["email", "firstname"] }],
    targetUrl: "https://www.example.com/hubspot/target",
  },
  title: "PetSpot",
};

const cardResponse: CardResponse = {
  actions: { baseUrls: ["https://www.example.com/hubspot"] },
  createdAt: "2019-10-30T03:30:17.883Z",
  display: { properties: [{ dataType: "STRING", label: "Pets Name", name: "pet_name" }] },
  fetch: {
    objectTypes: [{ name: "contacts", propertiesToSend: ["email", "firstname"] }],
    targetUrl: "https://www.example.com/hubspot/target",
  },
  id: "123",
  title: "PetSpot",
  updatedAt: "2019-11-30T03:30:17.883Z",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /sample-response",
      "GET /{appId}",
      "POST /{appId}",
      "DELETE /{appId}/{cardId}",
      "GET /{appId}/{cardId}",
      "PATCH /{appId}/{cardId}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("getSampleResponse decodes the card payload from /sample-response", async () => {
    const payload: IntegratorCardPayloadResponse = { responseVersion: "v3", totalCount: 1, sections: [] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getSampleResponse();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.hubapi.com/crm/v3/extensions/cards/sample-response");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listCards substitutes the appId path parameter and forwards the API key", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [cardResponse] }));
    const client = createClient({ fetch, apiKey: "client-key" });
    const result = await client.listCards(1234);
    expect(result.results).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/crm/v3/extensions/cards/1234");
    expect(url.searchParams.get("hapikey")).toBe("client-key");
    expect(calls[0]?.method).toBe("GET");
  });

  test("createCard posts a JSON body with the correct content type", async () => {
    const { fetch, calls } = mockFetch(() => json(cardResponse, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createCard(42, cardBody);
    expect(created.id).toBe("123");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(cardBody);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/crm/v3/extensions/cards/42");
  });

  test("getCard and updateCard hit /{appId}/{cardId} with the right verbs", async () => {
    const { fetch, calls } = mockFetch(() => json(cardResponse));
    const client = new OrchidClient({ fetch });
    await client.getCard(7, "card-1");
    await client.updateCard(7, "card-1", { title: "Renamed" });
    expect(calls.map((c) => c.method)).toEqual(["GET", "PATCH"]);
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      "/crm/v3/extensions/cards/7/card-1",
      "/crm/v3/extensions/cards/7/card-1",
    ]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ title: "Renamed" });
  });

  test("deleteCard tolerates a 204 no-content response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteCard(7, "card-1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ results: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result: CardListResponse = await client.listCards(1);
    expect(result).toEqual({ results: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getCard(1, "x").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listCards(1)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getSampleResponse()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listCards(1, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin paths", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test/cards" });
    expect(() => client.buildUrl("/sample-response")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient({ baseUrl: "https://example.test/cards" });
    expect(() => httpsClient.buildUrl("//evil.test/steal")).toThrow("URL origin mismatch");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.getSampleResponse()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("path templates require every parameter and encode values", () => {
    expect(() => fillPath("/{appId}/{cardId}", { appId: 1 })).toThrow("Missing path parameter: cardId");
    expect(fillPath("/{appId}", { appId: "a/b" })).toBe("/a%2Fb");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /sample-response",
      "GET /{appId}",
      "POST /{appId}",
      "GET /{appId}/{cardId}",
      "PATCH /{appId}/{cardId}",
      "DELETE /{appId}/{cardId}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_cards handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ results: [cardResponse] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_cards");
    if (!tool) {
      throw new Error("list_cards tool missing");
    }
    const result = await tool.handler({ appId: 5 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ results: [cardResponse] });
  });

  test("create_card handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_card", { appId: -1, body: cardBody });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_card", { appId: 1, body: cardBody });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("update_card and delete_card handlers reach the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(cardResponse)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const updated = await server.callTool("update_card", { appId: 2, cardId: "c1", body: { title: "New" } });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("delete_card", { appId: 2, cardId: "c1" });
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
