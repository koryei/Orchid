import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const SPEC_ENDPOINTS = [
  "GET /jod",
  "GET /jod/categories",
  "DELETE /joke",
  "GET /joke",
  "PATCH /joke",
  "PUT /joke",
  "GET /joke/categories/search",
  "GET /joke/list",
  "GET /joke/random",
  "GET /joke/search",
  "POST /joke/tags/add",
  "POST /joke/tags/remove",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(SPEC_ENDPOINTS);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getJokeOfTheDay forwards the category and sends the secret header", async () => {
    const payload = { success: { total: 1 }, contents: { jokes: [] } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const result = await client.getJokeOfTheDay({ category: "animal" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.jokes.one");
    expect(url.pathname).toBe("/jod");
    expect(url.searchParams.get("category")).toBe("animal");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("X-JokesOne-Api-Secret")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getJodCategories hits /jod/categories with no query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ contents: { categories: {} } }));
    const client = createClient({ fetch });
    await client.getJodCategories();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/jod/categories");
    expect(url.search).toBe("");
    expect(calls[0]?.headers.get("X-JokesOne-Api-Secret")).toBeNull();
  });

  test("deleteJoke issues a DELETE with the id query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.deleteJoke({ id: "abc123" });
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("id")).toBe("abc123");
  });

  test("getJoke, getRandomJoke and listJokes target their own paths", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.getJoke({ id: "j1" });
    await client.getRandomJoke();
    await client.listJokes({ start: 5 });
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual(["/joke", "/joke/random", "/joke/list"]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("id")).toBe("j1");
    expect(new URL(calls[2]?.url ?? "").searchParams.get("start")).toBe("5");
  });

  test("updateJoke joins tag arrays and createJoke sends required fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ success: { total: 1 } }));
    const client = new OrchidClient({ fetch });
    await client.updateJoke({ id: "j1", title: "T", tags: ["funny", "short"] });
    await client.createJoke({ title: "New", text: "Body", author: "Me", tags: "one,two" });
    const patch = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(patch.searchParams.get("tags")).toBe("funny,short");
    expect(patch.searchParams.get("title")).toBe("T");
    const put = new URL(calls[1]?.url ?? "");
    expect(calls[1]?.method).toBe("PUT");
    expect(put.searchParams.get("title")).toBe("New");
    expect(put.searchParams.get("text")).toBe("Body");
    expect(put.searchParams.get("author")).toBe("Me");
    expect(put.searchParams.get("tags")).toBe("one,two");
  });

  test("searchJokes and searchCategories forward every filter", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.searchJokes({ category: "work", query: "boss", minlength: 10, maxlength: 90, author: "A", private: true });
    await client.searchCategories({ query: "kid", start: 2 });
    const search = new URL(calls[0]?.url ?? "");
    expect(search.pathname).toBe("/joke/search");
    expect(search.searchParams.get("category")).toBe("work");
    expect(search.searchParams.get("query")).toBe("boss");
    expect(search.searchParams.get("minlength")).toBe("10");
    expect(search.searchParams.get("maxlength")).toBe("90");
    expect(search.searchParams.get("author")).toBe("A");
    expect(search.searchParams.get("private")).toBe("true");
    const cats = new URL(calls[1]?.url ?? "");
    expect(cats.pathname).toBe("/joke/categories/search");
    expect(cats.searchParams.get("query")).toBe("kid");
    expect(cats.searchParams.get("start")).toBe("2");
  });

  test("addJokeTags and removeJokeTags POST to their tag paths", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.addJokeTags({ id: "j1", tags: ["a"] });
    await client.removeJokeTags({ id: "j1", tags: "a,b" });
    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
      "POST /joke/tags/add",
      "POST /joke/tags/remove",
    ]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("tags")).toBe("a");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("tags")).toBe("a,b");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getRandomJoke()).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 503 } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getRandomJoke().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503 } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 401, message: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listJokes()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getRandomJoke({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/jod")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(SPEC_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_random_joke handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ contents: { jokes: [] } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_random_joke");
    if (!tool) {
      throw new Error("get_random_joke tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ contents: { jokes: [] } }));
  });

  test("create_joke validates its input before calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json({ success: { total: 1 } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_joke", { title: "Only a title" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const valid = await server.callTool("create_joke", { title: "T", text: "Body" });
    expect(valid.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  test("HTTP failures are reported as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 401, message: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("get_joke", { id: "j1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SPEC_ENDPOINTS.length);
  });
});
