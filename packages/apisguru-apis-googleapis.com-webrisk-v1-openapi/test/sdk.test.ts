import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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
      "GET /v1/hashes:search",
      "GET /v1/threatLists:computeDiff",
      "GET /v1/uris:search",
      "DELETE /v1/{name}",
      "GET /v1/{name}",
      "GET /v1/{name}/operations",
      "POST /v1/{name}:cancel",
      "POST /v1/{parent}/submissions",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("webrisk."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("searchHashes sends repeated threatTypes and the hash prefix", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ threats: [{ hash: "abc", threatTypes: ["MALWARE"] }], negativeExpireTime: "2030-01-01T00:00:00Z" })
    );
    const client = new OrchidClient({ fetch, apiKey: "key-1" });
    const result = await client.searchHashes({ hashPrefix: "AAAA", threatTypes: ["MALWARE", "SOCIAL_ENGINEERING"] });
    expect(result.threats?.[0]?.hash).toBe("abc");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://webrisk.googleapis.com");
    expect(url.pathname).toBe("/v1/hashes:search");
    expect(url.searchParams.getAll("threatTypes")).toEqual(["MALWARE", "SOCIAL_ENGINEERING"]);
    expect(url.searchParams.get("hashPrefix")).toBe("AAAA");
    expect(url.searchParams.get("key")).toBe("key-1");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("computeThreatListDiff maps constraint parameters onto dotted wire names", async () => {
    const { fetch, calls } = mockFetch(() => json({ responseType: "DIFF", newVersionToken: "tok" }));
    const client = createClient({ fetch });
    const result = await client.computeThreatListDiff({
      threatType: "MALWARE",
      maxDatabaseEntries: 1024,
      maxDiffEntries: 2048,
      supportedCompressions: ["RAW", "RICE"],
      versionToken: "previous",
    });
    expect(result.newVersionToken).toBe("tok");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/threatLists:computeDiff");
    expect(url.searchParams.get("constraints.maxDatabaseEntries")).toBe("1024");
    expect(url.searchParams.get("constraints.maxDiffEntries")).toBe("2048");
    expect(url.searchParams.getAll("constraints.supportedCompressions")).toEqual(["RAW", "RICE"]);
    expect(url.searchParams.get("threatType")).toBe("MALWARE");
    expect(url.searchParams.get("versionToken")).toBe("previous");
  });

  test("getOperation expands and encodes the operation name", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/1/operations/2", done: true }));
    const client = new OrchidClient({ fetch });
    const op = await client.getOperation("projects/1/operations/2");
    expect(op.done).toBe(true);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects%2F1%2Foperations%2F2");
    expect(calls[0]?.method).toBe("GET");
  });

  test("listOperations sends filter and pagination params", async () => {
    const { fetch, calls } = mockFetch(() => json({ operations: [{ name: "a" }], nextPageToken: "next" }));
    const client = new OrchidClient({ fetch });
    const page = await client.listOperations("projects/9", { filter: "done=true", pageSize: 5, pageToken: "tok" });
    expect(page.nextPageToken).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects%2F9/operations");
    expect(url.searchParams.get("filter")).toBe("done=true");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("tok");
  });

  test("cancelOperation and deleteOperation issue POST/DELETE with JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.cancelOperation("projects/1/operations/2", {});
    await client.deleteOperation("projects/1/operations/2");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects%2F1%2Foperations%2F2:cancel");
    expect(calls[0]?.body).toBe("{}");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("createSubmission posts the submission body to the project parent", async () => {
    const { fetch, calls } = mockFetch(() => json({ uri: "http://phish.example" }));
    const client = new OrchidClient({ fetch });
    const submission = await client.createSubmission("projects/42", { uri: "http://phish.example" });
    expect(submission.uri).toBe("http://phish.example");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects%2F42/submissions");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe('{"uri":"http://phish.example"}');
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ threat: {} })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.searchUris({ uri: "http://example.com" })).resolves.toEqual({ threat: {} });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getOperation("projects/1/operations/2").catch((err: unknown) => err);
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
    await expect(client.searchHashes()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.searchUris()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.searchUris({ uri: "x" }, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("blocks path traversal, CRLF injection and cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/uris:search")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient();
    expect(() => httpsClient.expandPath("/v1/{name}", { name: "../../etc/passwd" })).toThrow("Path traversal blocked");
    expect(() => httpsClient.expandPath("/v1/{name}", { name: "a\\b" })).toThrow("Path traversal blocked");
    expect(() => httpsClient.expandPath("/v1/{name}", { name: "a\r\nb" })).toThrow("Invalid CRLF sequence");
    expect(() => httpsClient.expandPath("/v1/{name}", {})).toThrow("Missing path parameter: name");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /v1/hashes:search",
      "GET /v1/threatLists:computeDiff",
      "GET /v1/uris:search",
      "DELETE /v1/{name}",
      "GET /v1/{name}",
      "GET /v1/{name}/operations",
      "POST /v1/{name}:cancel",
      "POST /v1/{parent}/submissions",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("search_uris handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ threat: { threatTypes: ["MALWARE"] } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "search_uris");
    if (!tool) {
      throw new Error("search_uris tool missing");
    }
    const result = await tool.handler({ uri: "http://example.com", threatTypes: ["MALWARE"] });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"threat":{"threatTypes":["MALWARE"]}}');
  });

  test("create_submission handler posts the URI and validates input", async () => {
    const { fetch, calls } = mockFetch(() => json({ uri: "http://phish.example" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_submission", { parent: "projects/1" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("create_submission", { parent: "projects/1", uri: "http://phish.example" });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.body).toBe('{"uri":"http://phish.example"}');
  });

  test("handlers report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("search_hashes", { hashPrefix: "AAAA" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});
