import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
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

const EXPECTED = [
  "POST /adult_content",
  "GET /adult_content/{taskId}",
  "POST /artistic_image",
  "GET /artistic_image/{taskId}",
  "POST /detect_object",
  "GET /detect_object/{taskId}",
  "POST /face",
  "GET /face/{taskId}",
  "POST /face_age",
  "GET /face_age/{taskId}",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(EXPECTED);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("createFaceTask posts JSON to /face with basic auth", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ image_url: "https://img.test/a.jpg", this_url: "https://aiception.com/api/v2.1/face/42" }, 201)
    );
    const client = new OrchidClient({ fetch, username: "user", password: "secret" });
    const task = await client.createFaceTask({ image_url: "https://img.test/a.jpg" });
    expect(task.this_url).toBe("https://aiception.com/api/v2.1/face/42");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://aiception.com/api/v2.1/face");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("user:secret")}`);
    expect(calls[0]?.body).toBe(JSON.stringify({ image_url: "https://img.test/a.jpg" }));
  });

  test("getFaceTask encodes the task id path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ image_url: "x", answer: 0.9 }));
    const client = createClient({ fetch });
    const task = await client.getFaceTask("a/b c");
    expect(task.answer).toBe(0.9);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://aiception.com/api/v2.1/face/a%252Fb%20c");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("createArtisticImage sends both image urls", async () => {
    const { fetch, calls } = mockFetch(() => json({ image_url: "content" }, 201));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.createArtisticImage({ image_url: "content", style_url: "style", async: false });
    expect(calls[0]?.url).toBe("https://example.test/api/artistic_image");
    expect(calls[0]?.body).toBe(
      JSON.stringify({ image_url: "content", style_url: "style", async: false })
    );
  });

  test("every POST helper targets its own path and every GET helper its task path", async () => {
    const { fetch, calls } = mockFetch(() => json({ image_url: "i" }, 201));
    const client = new OrchidClient({ fetch });
    await client.createAdultContentTask({ image_url: "i" });
    await client.createDetectObjectTask({ image_url: "i" });
    await client.createFaceAgeTask({ image_url: "i" });
    await client.getAdultContentTask("1");
    await client.getArtisticImage("2");
    await client.getDetectObjectTask("3");
    await client.getFaceAgeTask("4");
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "POST /api/v2.1/adult_content",
      "POST /api/v2.1/detect_object",
      "POST /api/v2.1/face_age",
      "GET /api/v2.1/adult_content/1",
      "GET /api/v2.1/artistic_image/2",
      "GET /api/v2.1/detect_object/3",
      "GET /api/v2.1/face_age/4",
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ image_url: "i" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getFaceTask("1")).resolves.toEqual({ image_url: "i" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getFaceTask("1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad image" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.createFaceTask({ image_url: "i" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getFaceTask("1")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects invalid protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/face")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({ image_url: "i" }));
    const injected = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    await expect(injected.getFaceTask("1")).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getFaceTask("1", { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(EXPECTED);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("create_face_task handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ image_url: "i", this_url: "u" }, 201));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "create_face_task");
    if (!tool) {
      throw new Error("create_face_task tool missing");
    }
    const result = await tool.handler({ image_url: "i" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ image_url: "i", this_url: "u" }));
    expect(calls[0]?.url).toBe("https://aiception.com/api/v2.1/face");
  });

  test("get_face_age_task handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_face_age_task", { taskId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_face_age_task", { taskId: "9" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("artistic image tool rejects missing style_url and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const invalid = await server.callTool("create_artistic_image", { image_url: "a" });
    expect(invalid.isError).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(EXPECTED.length);
  });
});
