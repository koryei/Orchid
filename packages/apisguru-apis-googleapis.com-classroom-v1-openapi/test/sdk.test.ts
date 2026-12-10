import { describe, expect, test } from "bun:test";
import { ApiError, ClassroomClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { OPERATIONS } from "../src/operations";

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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body,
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
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(OPERATIONS.length);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /v1/courses");
    expect(keys).toContain("POST /v1/courses/{courseId}/announcements/{id}:modifyAssignees");
    expect(keys).toContain("PUT /v1/courses/{id}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ClassroomClient", () => {
  test("list courses sends the GET request and decodes JSON", async () => {
    const payload = { courses: [{ id: "1", name: "Biology" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ClassroomClient({ fetch, accessToken: "token-1" });
    const result = await client.call<{ courses: { id: string }[] }>("classroom.courses.list", {
      query: { pageSize: 10, courseStates: ["ACTIVE", "ARCHIVED"] },
    });
    expect(result.courses[0]?.id).toBe("1");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://classroom.googleapis.com");
    expect(url.pathname).toBe("/v1/courses");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.getAll("courseStates")).toEqual(["ACTIVE", "ARCHIVED"]);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("create course interpolates path params and serialises the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "42", name: "Chem" }));
    const client = createClient({ fetch, baseUrl: "https://example.test/root/" });
    await client.call("classroom.courses.announcements.get", {
      path: { courseId: "c 1", id: "a/2" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/root/v1/courses/c%201/announcements/a%2F2");

    await client.call("classroom.courses.create", { body: { name: "Chem", ownerId: "me" } });
    expect(calls[1]?.method).toBe("POST");
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ name: "Chem", ownerId: "me" });
  });

  test("supports every HTTP verb of the document", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ClassroomClient({ fetch });
    await client.call("classroom.courses.update", { path: { id: "1" }, body: { name: "x" } });
    await client.call("classroom.courses.patch", { path: { id: "1" }, query: { updateMask: "name" } });
    await client.call("classroom.courses.delete", { path: { id: "1" } });
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("updateMask")).toBe("name");
  });

  test("rejects a missing path parameter", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new ClassroomClient({ fetch });
    await expect(client.call("classroom.courses.get", {})).rejects.toThrow(
      'Missing path parameter "id"'
    );
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ id: "1" })
    );
    const client = new ClassroomClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("classroom.courses.get", { path: { id: "1" } })).resolves.toEqual({
      id: "1",
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new ClassroomClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("classroom.courses.get", { path: { id: "1" } }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "denied" }, 403));
    const client = new ClassroomClient({ fetch, maxRetries: 3 });
    await expect(client.call("classroom.courses.list")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ClassroomClient({ fetch, maxRetries: 0 });
    await expect(client.call("classroom.courses.list")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ClassroomClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.call("classroom.courses.list", { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new ClassroomClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/courses")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const injectable = new ClassroomClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(injectable.call("classroom.courses.list")).rejects.toThrow("Invalid CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(OPERATIONS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(OPERATIONS.length);
  });

  test("tool schema requires declared path parameters", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "classroom.courses.get");
    if (!tool) {
      throw new Error("classroom.courses.get tool missing");
    }
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
    expect(tool.inputSchema.safeParse({ path: { id: "1" } }).success).toBe(true);
  });

  test("handler executes the SDK call and returns the payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ courses: [{ id: "7" }] }));
    const tools = createMcpTools(new ClassroomClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "classroom.courses.list");
    if (!tool) {
      throw new Error("classroom.courses.list tool missing");
    }
    const result = await tool.handler({ query: { pageSize: 5 } });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ courses: [{ id: "7" }] });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("5");
  });

  test("server reports validation and HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "bad token" }, 401));
    const server = createMcpServer(new ClassroomClient({ fetch }));
    const invalid = await server.callTool("classroom_courses_get", { path: {} });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("classroom_courses_get", { path: { id: "1" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new ClassroomClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(OPERATIONS.length);
  });
});
