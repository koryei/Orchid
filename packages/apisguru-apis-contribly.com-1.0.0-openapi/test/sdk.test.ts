import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ContriblyClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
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

function sortedKeys(entries: readonly { method: string; path: string }[]): string[] {
  return entries.map((e) => `${e.method} ${e.path}`).sort();
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(44);
    expect(new Set(keys).size).toBe(44);
    expect(keys).toContain("GET /artifact-formats");
    expect(keys).toContain("POST /contributions/{id}/moderate");
    expect(keys).toContain("GET /users/{id}/linked/{type}");
    expect(keys).toContain("POST /verify");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("ContriblyClient", () => {
  test("artifactFormats GETs the documented path", async () => {
    const payload = { contribution: [], cover: [], profileImage: [] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ContriblyClient({ fetch });
    const formats = await client.artifactFormats();
    expect(formats).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.contribly.com/1/artifact-formats");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listAssignments forwards query parameters and skips empty ones", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: "a1" }]));
    const client = createClient({ fetch });
    await client.listAssignments({ ownedBy: "u1", page: 2, pageSize: 25, open: true, q: "" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/1/assignments");
    expect(url.searchParams.get("ownedBy")).toBe("u1");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("open")).toBe("true");
    expect(url.searchParams.has("q")).toBe(false);
  });

  test("createAssignment posts a JSON body with content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "new-assignment" }));
    const client = new ContriblyClient({ fetch, token: "secret-token" });
    const created = await client.createAssignment({ name: "Snow pics" });
    expect(created).toEqual({ id: "new-assignment" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({ name: "Snow pics" });
  });

  test("path parameters are encoded into the URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "x" }));
    const client = new ContriblyClient({ fetch });
    await client.getUserLinkedProfile("user 1", "twitter/x");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/1/users/user%201/linked/twitter%2Fx");
  });

  test("previewNotification sends the message query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ subject: "Hi", html: "<p>Hi</p>", email: "a@b.c" }));
    const client = new ContriblyClient({ fetch });
    const preview = await client.previewNotification("c1", "contribution-published");
    expect(preview.subject).toBe("Hi");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/1/notifications/contributions/c1/preview");
    expect(url.searchParams.get("message")).toBe("contribution-published");
  });

  test("likeContribution returns a numeric count", async () => {
    const { fetch } = mockFetch(() => json(7));
    const client = new ContriblyClient({ fetch });
    await expect(client.likeContribution("c1")).resolves.toBe(7);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(["read"])
    );
    const client = new ContriblyClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listScopes()).resolves.toEqual(["read"]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new ContriblyClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.verify().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad" }, 400));
    const client = new ContriblyClient({ fetch, maxRetries: 3 });
    await expect(client.getForm("f1")).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ContriblyClient({ fetch, maxRetries: 0 });
    await expect(client.changeLog()).rejects.toThrow("Malformed JSON response");
  });

  test("honours a caller abort signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ContriblyClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.eventTypes({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols and CRLF header injection", async () => {
    expect(() => new ContriblyClient({ baseUrl: "ftp://example.test" }).buildUrl("/scopes")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json([]));
    const client = new ContriblyClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.listScopes()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("fillPath reports missing path parameters", () => {
    expect(fillPath("/tags/{id}", { id: "t1" })).toBe("/tags/t1");
    expect(() => fillPath("/tags/{id}", {})).toThrow("Missing path parameter: id");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(44);
    expect(new Set(keys).size).toBe(44);
    expect(sortedKeys(MCP_TOOLS)).toEqual(sortedKeys(SDK_ENDPOINTS));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("artifact_formats handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ contribution: [], cover: [], profileImage: [] }));
    const tools = createMcpTools(new ContriblyClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "artifact_formats");
    if (!tool) {
      throw new Error("artifact_formats tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("profileImage");
  });

  test("list_contributions validates input and forwards filters", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: "c1" }]));
    const server = createMcpServer(new ContriblyClient({ fetch }));
    const invalid = await server.callTool("list_contributions", { radius: "far" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("list_contributions", { assignment: "a1", country: "GB", hasLocation: true });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("assignment")).toBe("a1");
    expect(url.searchParams.get("country")).toBe("GB");
    expect(url.searchParams.get("hasLocation")).toBe("true");
  });

  test("create_tag posts the body through to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "t1", name: "snow" }));
    const server = createMcpServer(new ContriblyClient({ fetch }));
    const result = await server.callTool("create_tag", { body: { name: "snow" } });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({ name: "snow" });
  });

  test("get_user_linked_profile requires both path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "u1", name: "Ada" }));
    const server = createMcpServer(new ContriblyClient({ fetch }));
    const invalid = await server.callTool("get_user_linked_profile", { id: "u1" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_user_linked_profile", { id: "u1", type: "twitter" });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/1/users/u1/linked/twitter");
  });

  test("moderate_contribution reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new ContriblyClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("moderate_contribution", { id: "c1", body: { notes: "no" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const { fetch } = mockFetch(() => json([]));
    const server = createMcpServer(new ContriblyClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(44);
  });
});
