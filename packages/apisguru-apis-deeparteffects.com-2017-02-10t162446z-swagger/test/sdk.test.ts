import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type UploadRequest,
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

const UPLOAD: UploadRequest = {
  imageBase64Encoded: "aW1hZ2U=",
  styleId: "style-1",
  imageSize: 512,
  optimizeForPrint: true,
  partnerId: "partner-1",
  useOriginalColors: false,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /noauth/result",
      "GET /noauth/styles",
      "POST /noauth/upload",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listStyles decodes the catalogue and hits /noauth/styles", async () => {
    const payload = { styles: [{ id: "1", title: "Udnie", url: "https://x/1", description: "d" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const styles = await client.listStyles();
    expect(styles).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.deeparteffects.com/v1/noauth/styles");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getResult forwards submissionId and the api key header", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "finished", url: "https://x/out" }));
    const client = createClient({ fetch, apiKey: "secret-key" });
    const result = await client.getResult({ submissionId: "sub-42" });
    expect(result).toEqual({ status: "finished", url: "https://x/out" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/noauth/result");
    expect(url.searchParams.get("submissionId")).toBe("sub-42");
    expect(calls[0]?.headers.get("x-api-key")).toBe("secret-key");
  });

  test("getResult omits an undefined submissionId", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "new" }));
    await new OrchidClient({ fetch }).getResult();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.search).toBe("");
  });

  test("uploadImage posts the JSON body to /noauth/upload", async () => {
    const { fetch, calls } = mockFetch(() => json({ submissionId: "sub-7" }));
    const client = new OrchidClient({ fetch });
    const response = await client.uploadImage(UPLOAD);
    expect(response).toEqual({ submissionId: "sub-7" });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/noauth/upload");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(UPLOAD);
  });

  test("honours a custom baseUrl and normalizes trailing slashes", async () => {
    const { fetch, calls } = mockFetch(() => json({ styles: [] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/v2/" });
    await client.listStyles();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v2/noauth/styles");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ styles: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listStyles()).resolves.toEqual({ styles: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listStyles().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "Invalid request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getResult({ submissionId: "nope" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listStyles()).rejects.toThrow("Malformed JSON response");
  });

  test("returns plain text bodies for non-JSON error payloads", async () => {
    const { fetch } = mockFetch(() => new Response("gateway failure", { status: 500 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.listStyles().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.body).toBe("gateway failure");
    }
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listStyles({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/noauth/styles")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "x-evil": "a\r\nb" } });
    await expect(client.listStyles()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /noauth/result", "GET /noauth/styles", "POST /noauth/upload"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_styles handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ styles: [{ id: "1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_styles");
    if (!tool) {
      throw new Error("list_styles tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"styles\":[{\"id\":\"1\"}]}");
  });

  test("upload_image handler validates input and forwards the payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ submissionId: "sub-9" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("upload_image", { styleId: "s" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("upload_image", UPLOAD);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("{\"submissionId\":\"sub-9\"}");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(UPLOAD);
  });

  test("get_result handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "Invalid request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("get_result", { submissionId: "sub-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
