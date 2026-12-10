import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  expandPath,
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

const SPEC_KEYS = [
  "PATCH /v1beta/{name}",
  "POST /v1beta/{parent}/ideaActivities",
  "GET /v1beta/{parent}/ideas",
  "GET /v1beta/{parent}/locales",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(SPEC_KEYS);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("expandPath substitutes and encodes path parameters", () => {
    expect(expandPath("/v1beta/{parent}/ideas", { parent: "publishers/acme/properties/42" })).toBe(
      "/v1beta/publishers/acme/properties/42/ideas"
    );
    expect(() => expandPath("/v1beta/{parent}/ideas", {})).toThrow("Missing path parameter");
    expect(() => expandPath("/v1beta/{name}", { name: "../../etc" })).toThrow("Invalid path parameter");
  });
});

describe("OrchidClient", () => {
  test("listAvailableLocales hits the locales endpoint with pagination", async () => {
    const payload = {
      availableLocales: [{ locale: "en", name: "platforms/web/properties/1/locales/en" }],
      nextPageToken: "next",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listAvailableLocales({
      parent: "platforms/web/property/1",
      pageSize: 25,
      pageToken: "abc",
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://ideahub.googleapis.com");
    expect(url.pathname).toBe("/v1beta/platforms/web/property/1/locales");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("abc");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listIdeas forwards filter, ordering and standard params", async () => {
    const payload = { ideas: [{ name: "ideas/1", text: "hello" }], nextPageToken: "n2" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, apiKey: "client-key" });
    const result = await client.listIdeas({
      parent: "publishers/acme/properties/9",
      filter: "saved(true)",
      orderBy: "name",
      pageSize: 10,
      alt: "json",
      prettyPrint: true,
      quotaUser: "tester",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta/publishers/acme/properties/9/ideas");
    expect(url.searchParams.get("filter")).toBe("saved(true)");
    expect(url.searchParams.get("orderBy")).toBe("name");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("tester");
    expect(url.searchParams.get("key")).toBe("client-key");
  });

  test("createIdeaActivity POSTs a JSON body and honours a per-call key", async () => {
    const payload = { name: "platforms/web/properties/1/ideaActivities/2", type: "POST_DRAFTED" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const result = await client.createIdeaActivity({
      parent: "platforms/web/property/1",
      body: { ideas: ["ideas/7"], type: "POST_DRAFTED" },
      key: "call-key",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1beta/platforms/web/property/1/ideaActivities");
    expect(url.searchParams.get("key")).toBe("call-key");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ ideas: ["ideas/7"], type: "POST_DRAFTED" });
  });

  test("patchTopicState PATCHes with updateMask and body", async () => {
    const payload = { name: "platforms/web/properties/1/topicStates/5", saved: true };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.patchTopicState({
      name: "platforms/web/properties/1/topicStates/5",
      updateMask: "saved",
      body: { saved: true },
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta/platforms/web/properties/1/topicStates/5");
    expect(url.searchParams.get("updateMask")).toBe("saved");
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ saved: true });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ availableLocales: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAvailableLocales({ parent: "platforms/web/property/1" })).resolves.toEqual({
      availableLocales: [],
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listIdeas({ parent: "publishers/a/properties/b" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.patchTopicState({ name: "platforms/web/properties/1/topicStates/5" })).rejects.toThrow(
      "HTTP 401"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listAvailableLocales({ parent: "platforms/web/property/1" })).rejects.toThrow(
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
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listIdeas({ parent: "publishers/a/properties/b" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1beta/x")).toThrow("Unsupported protocol");
    const injected = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "value\r\nInjected: 1" },
    });
    await expect(injected.listAvailableLocales({ parent: "platforms/web/property/1" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(SPEC_KEYS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("locales tool executes the SDK call", async () => {
    const payload = { availableLocales: [{ locale: "de" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "ideahub_locales_list");
    if (!tool) {
      throw new Error("locales tool missing");
    }
    const result = await tool.handler({ parent: "platforms/web/property/1", pageSize: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("ideas and activity tools validate input and surface HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("ideahub_ideas_list", { parent: "" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("ideahub_ideas_list", { parent: "publishers/a/properties/b" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    const activity = await server.callTool("ideahub_idea_activities_create", {
      parent: "platforms/web/property/1",
      body: { ideas: ["ideas/1"] },
    });
    expect(activity.isError).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("topic state tool rejects unknown fields and unknown tools error out", async () => {
    const { fetch } = mockFetch(() => json({ saved: true }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const rejected = await server.callTool("ideahub_topic_states_patch", {
      name: "platforms/web/properties/1/topicStates/5",
      bogus: 1,
    });
    expect(rejected.isError).toBe(true);
    const ok = await server.callTool("ideahub_topic_states_patch", {
      name: "platforms/web/properties/1/topicStates/5",
      updateMask: "saved",
      body: { saved: true },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("{\"saved\":true}");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
