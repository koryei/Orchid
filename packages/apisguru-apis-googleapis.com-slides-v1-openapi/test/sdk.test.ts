import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /v1/presentations",
      "GET /v1/presentations/{presentationId}",
      "GET /v1/presentations/{presentationId}/pages/{pageObjectId}",
      "GET /v1/presentations/{presentationId}/pages/{pageObjectId}/thumbnail",
      "POST /v1/presentations/{presentationId}:batchUpdate",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("slides."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("createPresentation posts the body and returns the created presentation", async () => {
    const { fetch, calls } = mockFetch(() => json({ presentationId: "p1", title: "Deck" }));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const created = await client.createPresentation({ title: "Deck" });
    expect(created.presentationId).toBe("p1");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://slides.googleapis.com/v1/presentations");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.body).toBe(JSON.stringify({ title: "Deck" }));
  });

  test("getPresentation encodes the path id and forwards query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ presentationId: "a/b", title: "T" }));
    const client = createClient({ fetch, apiKey: "api-key" });
    const presentation = await client.getPresentation("a/b", { fields: "title", prettyPrint: true });
    expect(presentation.title).toBe("T");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/presentations/a%252Fb");
    expect(url.searchParams.get("fields")).toBe("title");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(calls[0]?.method).toBe("GET");
  });

  test("getPage and getPageThumbnail hit the nested page routes", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/thumbnail")
        ? json({ contentUrl: "https://img.test/t.png", width: 10, height: 5 })
        : json({ objectId: "page-1", pageType: "SLIDE" })
    );
    const client = new OrchidClient({ fetch });
    const page = await client.getPage("pres-1", "page-1");
    const thumbnail = await client.getPageThumbnail("pres-1", "page-1", {
      mimeType: "PNG",
      thumbnailSize: "LARGE",
    });
    expect(page.objectId).toBe("page-1");
    expect(thumbnail.contentUrl).toBe("https://img.test/t.png");
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      "/v1/presentations/pres-1/pages/page-1",
      "/v1/presentations/pres-1/pages/page-1/thumbnail",
    ]);
    const thumbQuery = new URL(calls[1]?.url ?? "").searchParams;
    expect(thumbQuery.get("thumbnailProperties.mimeType")).toBe("PNG");
    expect(thumbQuery.get("thumbnailProperties.thumbnailSize")).toBe("LARGE");
  });

  test("batchUpdate posts requests and returns replies", async () => {
    const { fetch, calls } = mockFetch(() => json({ presentationId: "pres-1", replies: [{ createSlide: {} }] }));
    const client = new OrchidClient({ fetch });
    const response = await client.batchUpdate("pres-1", { requests: [{ createSlide: {} }] });
    expect(response.presentationId).toBe("pres-1");
    expect(response.replies).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://slides.googleapis.com/v1/presentations/pres-1:batchUpdate");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe(JSON.stringify({ requests: [{ createSlide: {} }] }));
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ presentationId: "p1" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getPresentation("p1")).resolves.toEqual({ presentationId: "p1" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getPage("p1", "page-1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors and rejects malformed JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getPresentation("p1")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const brokenClient = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(brokenClient.getPresentation("p1")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal and rejects cross-origin base URLs", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getPresentation("p1", {}, { signal: controller.signal })).rejects.toThrow("aborted");
    expect(() => new OrchidClient({ baseUrl: "ftp://slides.test" }).buildUrl("/v1/presentations")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "POST /v1/presentations",
      "GET /v1/presentations/{presentationId}",
      "GET /v1/presentations/{presentationId}/pages/{pageObjectId}",
      "GET /v1/presentations/{presentationId}/pages/{pageObjectId}/thumbnail",
      "POST /v1/presentations/{presentationId}:batchUpdate",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handlers execute the SDK calls for every tool", async () => {
    const { fetch } = mockFetch(() => json({ presentationId: "p1", objectId: "o1" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const inputFor = (path: string): Record<string, unknown> => {
      if (path === "/v1/presentations") return { presentation: { title: "Deck" } };
      if (path.endsWith(":batchUpdate")) return { presentationId: "p1", requests: [{ createSlide: {} }] };
      if (path.includes("{pageObjectId}")) return { presentationId: "p1", pageObjectId: "page-1" };
      return { presentationId: "p1" };
    };
    const results = await Promise.all(tools.map((tool) => tool.handler(inputFor(tool.path))));
    expect(results).toHaveLength(5);
    for (const result of results) {
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.type).toBe("text");
      expect(result.content[0]?.text).toContain("presentationId");
    }
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("slides_presentations_get", { presentationId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("slides_presentations_get", { presentationId: "p1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools lists every operation", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
    expect(server.name).toBe("apisguru-apis-googleapis.com-slides-v1-openapi");
  });
});
