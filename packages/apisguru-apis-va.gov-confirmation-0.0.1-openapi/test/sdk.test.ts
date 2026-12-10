import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  VeteranConfirmationClient,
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

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const validRequest = {
  ssn: "555-55-5555",
  first_name: "John",
  last_name: "Doe",
  birth_date: "1965-01-01",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)).toEqual(["POST /status"]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("VeteranConfirmationClient", () => {
  test("getVeteranStatus posts the request body to /status and decodes the verdict", async () => {
    const { fetch, calls } = mockFetch(() => json({ veteran_status: "confirmed" }));
    const client = new VeteranConfirmationClient({ fetch, apiKey: "test-key" });
    const result = await client.getVeteranStatus(validRequest);
    expect(result).toEqual({ veteran_status: "confirmed" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://sandbox-api.va.gov/services/veteran_confirmation/v0/status");
    expect(calls[0]?.headers.get("apikey")).toBe("test-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(validRequest);
  });

  test("honours a custom base URL and forwards optional fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ veteran_status: "not confirmed" }));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    const result = await client.getVeteranStatus({ ...validRequest, middle_name: "Theodore", gender: "M" });
    expect(result.veteran_status).toBe("not confirmed");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/status");
    expect(calls[0]?.headers.get("apikey")).toBeNull();
    expect(JSON.parse(calls[0]?.body ?? "{}").gender).toBe("M");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ errors: [{ title: "Rate limited" }] }, 429, { "Retry-After": "0" })
        : json({ veteran_status: "confirmed" })
    );
    const client = new VeteranConfirmationClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getVeteranStatus(validRequest)).resolves.toEqual({ veteran_status: "confirmed" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ code: "503" }] }, 503));
    const client = new VeteranConfirmationClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getVeteranStatus(validRequest).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.apiError?.errors?.[0]?.code).toBe("503");
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors and exposes the authorization envelope", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "No API key found in request" }, 401));
    const client = new VeteranConfirmationClient({ fetch, maxRetries: 3 });
    const error = await client.getVeteranStatus(validRequest).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
      expect(error.authorizationError?.message).toBe("No API key found in request");
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new VeteranConfirmationClient({ fetch, maxRetries: 0 });
    await expect(client.getVeteranStatus(validRequest)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new VeteranConfirmationClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getVeteranStatus(validRequest, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and cross-origin paths", () => {
    const ftpClient = new VeteranConfirmationClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/status")).toThrow("Unsupported protocol");
    const client = new VeteranConfirmationClient({ baseUrl: "https://example.test" });
    expect(client.buildUrl("status", { version: "v0" }).toString()).toBe(
      "https://example.test/status?version=v0"
    );
    expect(() => client.buildUrl("//evil.test/status")).toThrow("URL origin mismatch");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["POST /status"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse(validRequest).success).toBe(true);
      expect(tool.inputSchema.safeParse({ ...validRequest, gender: "X" }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ ...validRequest, ssn: undefined }).success).toBe(false);
    }
  });

  test("get_veteran_status handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ veteran_status: "confirmed" }));
    const tools = createMcpTools(new VeteranConfirmationClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_veteran_status");
    if (!tool) {
      throw new Error("get_veteran_status tool missing");
    }
    const result = await tool.handler(validRequest);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"veteran_status\":\"confirmed\"}");
    expect(calls).toHaveLength(1);
  });

  test("get_veteran_status validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "Invalid API token" }, 403));
    const server = createMcpServer(new VeteranConfirmationClient({ fetch }));
    const invalid = await server.callTool("get_veteran_status", { ssn: "555-55-5555" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_veteran_status", validRequest);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new VeteranConfirmationClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
