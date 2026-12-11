import { describe, expect, test } from "bun:test";
import {
  ApiError,
  RecoveryReadinessClient,
  SDK_ENDPOINTS,
  createClient,
  type Cell,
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

const cellArn = "arn:aws:route53-recovery-readiness::123456789012:cell/cell-a";
const cell: Cell = {
  CellArn: cellArn,
  CellName: "cell-a",
  Cells: [],
  ParentReadinessScopes: ["arn:aws:route53-recovery-readiness::123456789012:recovery-group/rg-a"],
  Tags: { env: "prod" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(32);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(32);
    expect(keys).toContain("POST /cells");
    expect(keys).toContain("GET /cells/{cellName}");
    expect(keys).toContain("DELETE /tags/{resource-arn}#tagKeys");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("RecoveryReadinessClient", () => {
  test("createCell posts the required body to /cells", async () => {
    const { fetch, calls } = mockFetch(() => json(cell));
    const client = new RecoveryReadinessClient({ fetch });
    const result = await client.createCell({ cellName: "cell-a", tags: { env: "prod" } });
    expect(result).toEqual(cell);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://route53-recovery-readiness.us-east-1.amazonaws.com");
    expect(url.pathname).toBe("/cells");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ cellName: "cell-a", tags: { env: "prod" } });
  });

  test("listCells sends pagination query parameters", async () => {
    const payload = { Cells: [cell], NextToken: "token-2" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, region: "eu-west-1" });
    const result = await client.listCells({ maxResults: 10, nextToken: "token-1" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://route53-recovery-readiness.eu-west-1.amazonaws.com");
    expect(url.searchParams.get("maxResults")).toBe("10");
    expect(url.searchParams.get("nextToken")).toBe("token-1");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.body).toBeNull();
  });

  test("getCell and updateCell target /cells/{cellName}", async () => {
    const { fetch, calls } = mockFetch(() => json(cell));
    const client = new RecoveryReadinessClient({ fetch });
    await client.getCell({ cellName: "cell-a" });
    await client.updateCell({ cellName: "cell-a", cells: ["arn:nested"] });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/cells/cell-a");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("PUT");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ cells: ["arn:nested"] });
  });

  test("deleteCell tolerates an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new RecoveryReadinessClient({ fetch });
    await expect(client.deleteCell({ cellName: "cell-a" })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("untagResource sends repeated tagKeys and drops the URL fragment", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new RecoveryReadinessClient({ fetch });
    await client.untagResource({ resourceArn: "arn:aws:res/one", tagKeys: ["a", "b"] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/tags/${encodeURIComponent("arn:aws:res/one")}`);
    expect(url.hash).toBe("");
    expect(url.searchParams.getAll("tagKeys")).toEqual(["a", "b"]);
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("tagResource posts the tags map to /tags/{resource-arn}", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new RecoveryReadinessClient({ fetch });
    await client.tagResource({ resourceArn: "arn:aws:res/one", tags: { team: "sre" } });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/tags/${encodeURIComponent("arn:aws:res/one")}`);
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { team: "sre" } });
  });

  test("merges constructor and per-call SigV4 headers", async () => {
    const { fetch, calls } = mockFetch(() => json(cell));
    const client = new RecoveryReadinessClient({
      fetch,
      headers: { "X-Amz-Date": "20240101T000000Z" },
    });
    await client.getCell({
      cellName: "cell-a",
      headers: { "X-Amz-Security-Token": "session-token" },
    });
    expect(calls[0]?.headers.get("X-Amz-Date")).toBe("20240101T000000Z");
    expect(calls[0]?.headers.get("X-Amz-Security-Token")).toBe("session-token");
  });

  test("honours a custom baseUrl and keeps requests same-origin", () => {
    const client = new RecoveryReadinessClient({
      baseUrl: "https://example.test/api/",
      allowedHosts: ["example.test"],
    });
    const url = client.buildUrl("/cells/{cellName}", { cellName: "cell-a" }, { maxResults: 5 });
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/cells/cell-a");
    expect(url.searchParams.get("maxResults")).toBe("5");
  });

  test("rejects unsupported protocols and unsafe path parameters", () => {
    const ftpClient = new RecoveryReadinessClient({
      baseUrl: "ftp://example.test",
      allowedHosts: ["example.test"],
    });
    expect(() => ftpClient.buildUrl("/cells")).toThrow("Unsupported protocol");
    const httpsClient = new RecoveryReadinessClient({
      baseUrl: "https://example.test",
      allowedHosts: ["example.test"],
    });
    expect(() => httpsClient.buildUrl("/cells/{cellName}", { cellName: "../../etc/passwd" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => httpsClient.buildUrl("/cells/{cellName}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(cell));
    const client = new RecoveryReadinessClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.getCell({ cellName: "cell-a" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("validates parameters before sending anything", async () => {
    const { fetch, calls } = mockFetch(() => json(cell));
    const client = new RecoveryReadinessClient({ fetch });
    await expect(client.createCell({ cellName: "" })).rejects.toThrow("cellName is required");
    await expect(client.listCells({ maxResults: 5000 })).rejects.toThrow("maxResults");
    await expect(
      client.createResourceSet({ resourceSetName: "rs", resourceSetType: "nope", resources: [] })
    ).rejects.toThrow("resourceSetType");
    await expect(client.untagResource({ resourceArn: "arn:x", tagKeys: [] })).rejects.toThrow(
      "tagKeys is required"
    );
    expect(calls).toHaveLength(0);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(cell)
    );
    const client = new RecoveryReadinessClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCell({ cellName: "cell-a" })).resolves.toEqual(cell);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new RecoveryReadinessClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listCells().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("maps documented 4xx responses without retrying", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "not found" }, 480));
    const client = new RecoveryReadinessClient({ fetch, maxRetries: 3 });
    const error = await client.getCell({ cellName: "cell-a" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(480);
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new RecoveryReadinessClient({ fetch, maxRetries: 0 });
    await expect(client.listCells()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new RecoveryReadinessClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getCell({ cellName: "cell-a", signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(32);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(32);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("create_cell handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(cell));
    const tools = createMcpTools(new RecoveryReadinessClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "create_cell");
    if (!tool) {
      throw new Error("create_cell tool missing");
    }
    const result = await tool.handler({ cellName: "cell-a" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(cell);
    expect(calls).toHaveLength(1);
  });

  test("list_cells handler forwards pagination", async () => {
    const { fetch, calls } = mockFetch(() => json({ Cells: [cell] }));
    const tools = createMcpTools(new RecoveryReadinessClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_cells");
    if (!tool) {
      throw new Error("list_cells tool missing");
    }
    const result = await tool.handler({ maxResults: 5 });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("maxResults")).toBe("5");
  });

  test("delete_cell handler reports success for an empty response", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new RecoveryReadinessClient({ fetch }));
    const result = await server.callTool("delete_cell", { cellName: "cell-a" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("success");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 484));
    const server = createMcpServer(new RecoveryReadinessClient({ fetch }));
    const invalid = await server.callTool("get_cell", { cellName: "" });
    expect(invalid.isError).toBe(true);
    const unknownField = await server.callTool("get_cell", { cellName: "cell-a", extra: true });
    expect(unknownField.isError).toBe(true);
    const failure = await server.callTool("get_cell", { cellName: "cell-a" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("484:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(
      new RecoveryReadinessClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(32);
    expect(server.name).toBe(
      "apisguru-apis-amazonaws.com-route53-recovery-readiness-2019-12-02-openapi"
    );
  });
});
