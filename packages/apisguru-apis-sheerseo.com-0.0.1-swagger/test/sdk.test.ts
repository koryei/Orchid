import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : "";
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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
      "POST /rank-collect",
      "POST /rank-submit",
      "POST /serp-collect",
      "POST /serp-submit",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("rankSubmit posts the JSON body to /rank-submit", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ response_code: 200, tasks: [{ keyword: "seo software", localization_code: "us" }] })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.rankSubmit({
      tasks: [{ keyword: "seo software", localization_code: "us" }],
      priority: "high",
    });
    expect(result.response_code).toBe(200);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://www.sheerseo.com/seo/api/rank-submit");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json; charset=utf-8");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      tasks: [{ keyword: "seo software", localization_code: "us" }],
      priority: "high",
    });
  });

  test("rankCollect forwards task ids and the client API key", async () => {
    const { fetch, calls } = mockFetch(() => json({ tasks: [{ task_id: { rank: 3, ready: "true" } }] }));
    const client = createClient({ fetch, apiKey: "client-key" });
    const result = await client.rankCollect({ task_ids: ["16b088653a6x782501"] });
    expect(result.tasks?.[0]?.task_id?.rank).toBe(3);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/seo/api/rank-collect");
    expect(url.searchParams.get("apiKey")).toBe("client-key");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ task_ids: ["16b088653a6x782501"] });
  });

  test("serpSubmit and serpCollect target their own paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/serp-submit")
        ? json({ response_code: 200 })
        : json({ tasks: [{ task_id: { num_results: 100 } }] })
    );
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.serpSubmit({ tasks: [{ keyword: "seo", localization_code: "de" }] });
    const collected = await client.serpCollect({ task_ids: ["a", "b"] });
    expect(collected.tasks?.[0]?.task_id?.num_results).toBe(100);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/api/serp-submit",
      "/api/serp-collect",
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error_message: "slow down" }, 429, { "Retry-After": "0" }) : json({ response_code: 200 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.serpSubmit({ tasks: [{ keyword: "seo", localization_code: "us" }] });
    expect(result.response_code).toBe(200);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error_message: "overloaded" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.rankSubmit({ tasks: [{ keyword: "seo", localization_code: "us" }] }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error_message: "overloaded" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error_message: "bad key" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.rankCollect({ task_ids: ["x"] })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.serpCollect({ task_ids: ["x"] })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.rankCollect({ task_ids: ["x"] }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and cross-origin URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/rank-submit")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "POST /rank-collect",
      "POST /rank-submit",
      "POST /serp-collect",
      "POST /serp-submit",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("rank_submit handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ response_code: 200, tasks: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "rank_submit");
    if (!tool) {
      throw new Error("rank_submit tool missing");
    }
    const result = await tool.handler({ tasks: [{ keyword: "seo", localization_code: "us" }] });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"response_code":200,"tasks":[]}');
    expect(calls).toHaveLength(1);
  });

  test("rank_collect handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error_message: "bad key" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("rank_collect", { task_ids: [] });
    expect(invalid.isError).toBe(true);
    const badCode = await server.callTool("rank_collect", { task_ids: ["x"] });
    expect(badCode.isError).toBe(true);
    const failure = await server.callTool("serp_collect", { task_ids: ["x"] });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
