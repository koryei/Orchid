import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ProjectScan,
  type ScanFile,
  type ScansEnvelope,
} from "../src/client";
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

const scan: ProjectScan = {
  id: "604cdbc9319f0564a8648661",
  name: "ve-core",
  dependencies_count: 31,
  file_count: 1,
  file_ids: ["604cdbc9319f0564a8648662"],
  outdated_count: 0,
};

const scansEnvelope: ScansEnvelope = {
  result: {
    current_page: 1,
    max_pages: 6,
    organisation: "versioneye",
    per_page: 50,
    project_scans: [scan],
    total_count: 253,
  },
};

const scanFile: ScanFile = {
  id: "604cdbc9319f0564a8648662",
  file_name: "Gemfile.lock",
  language: "Ruby",
  dependency_manager: "gem",
  dependencies_count: 31,
  dependencies: [{ id: "604cdbc9319f0564a8648677", name: "activemodel", language: "Ruby" }],
  max_pages: 1,
  per_page: 50,
  scopes: ["compile"],
  parsing_errors: [],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /api/v1/scans",
      "GET /api/v1/scans/{id}",
      "GET /api/v1/scans/{id}/files/{file_id}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listScans decodes the result envelope and forwards filters", async () => {
    const { fetch, calls } = mockFetch(() => json(scansEnvelope));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const result = await client.listScans({ name: "ve-core", perPage: 50 });
    expect(result.result?.total_count).toBe(253);
    expect(result.result?.project_scans?.[0]?.name).toBe("ve-core");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/scans");
    expect(url.searchParams.get("name")).toBe("ve-core");
    expect(url.searchParams.get("per_page")).toBe("50");
  });

  test("sends the API key in the apiKey header", async () => {
    const { fetch, calls } = mockFetch(() => json(scansEnvelope));
    const client = createClient({ fetch, apiKey: "secret-key" });
    await client.listScans();
    expect(calls[0]?.headers.get("apiKey")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.method).toBe("GET");
  });

  test("getScan interpolates the id and returns the scan payload", async () => {
    const { fetch, calls } = mockFetch(() => json(scan));
    const client = new OrchidClient({ fetch });
    const result = await client.getScan("604cdbc9319f0564a8648661");
    expect(result.name).toBe("ve-core");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/scans/604cdbc9319f0564a8648661");
  });

  test("getScanFile interpolates both ids and forwards per_page", async () => {
    const { fetch, calls } = mockFetch(() => json(scanFile));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/" });
    const result = await client.getScanFile("scan-1", "file-1", { perPage: "10" });
    expect(result.file_name).toBe("Gemfile.lock");
    expect(result.dependencies?.[0]?.name).toBe("activemodel");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1/scans/scan-1/files/file-1");
    expect(url.searchParams.get("per_page")).toBe("10");
  });

  test("rejects path traversal characters in path parameters", () => {
    const { fetch, calls } = mockFetch(() => json(scan));
    const client = new OrchidClient({ fetch });
    expect(() => client.getScan("../admin")).toThrow("Invalid scan id");
    expect(() => client.getScanFile("scan-1", "a/b")).toThrow("Invalid file id");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(scan)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getScan("scan-1")).resolves.toMatchObject({ name: "ve-core" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listScans().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "scan not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getScan("missing")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listScans()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listScans({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/api/v1/scans")).toThrow("Unsupported protocol");
    const injecting = new OrchidClient({ apiKey: "bad\r\nvalue", fetch: mockFetch(() => json({})).fetch });
    await expect(injecting.listScans()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /api/v1/scans",
      "GET /api/v1/scans/{id}",
      "GET /api/v1/scans/{id}/files/{file_id}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_scans handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(scansEnvelope));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_scans");
    if (!tool) {
      throw new Error("list_scans tool missing");
    }
    const result = await tool.handler({ perPage: 50 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").result.total_count).toBe(253);
  });

  test("get_scan_file handler returns the file object", async () => {
    const { fetch, calls } = mockFetch(() => json(scanFile));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_scan_file", { id: "scan-1", fileId: "file-1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").file_name).toBe("Gemfile.lock");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/scans/scan-1/files/file-1");
  });

  test("get_scan handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "scan not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_scan", { id: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_scan", { id: "missing" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
