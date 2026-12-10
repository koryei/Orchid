import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

function envelope(result: unknown): { success: boolean; result: unknown } {
  return { success: true, result };
}

const SPEC_PATH = join(
  import.meta.dir,
  "..",
  "..",
  "..",
  "specs",
  "valid",
  "apisguru-apis-gov.bc.ca-bcdc-3.0.1-openapi.json"
);

function specOperations(): string[] {
  const doc = JSON.parse(readFileSync(SPEC_PATH, "utf8")) as {
    paths: Record<string, Record<string, unknown>>;
  };
  const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
  const out: string[] = [];
  for (const [path, ops] of Object.entries(doc.paths)) {
    for (const method of methods) {
      if (ops[method]) {
        out.push(`${method.toUpperCase()} ${path}`);
      }
    }
  }
  return out.sort();
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const fromSpec = specOperations();
    const fromSdk = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(fromSpec.length).toBe(22);
    expect(fromSdk).toEqual(fromSpec);
    expect(new Set(fromSdk).size).toBe(fromSdk.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("organizationList hits the action path with pagination params", async () => {
    const { fetch, calls } = mockFetch(() => json(envelope(["ministry-of-agriculture"])));
    const client = new OrchidClient({ fetch });
    const response = await client.organizationList({ offset: 10, limit: 5 });
    expect(response.result).toEqual(["ministry-of-agriculture"]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://catalogue.data.gov.bc.ca");
    expect(url.pathname).toBe("/api/3/action/organization_list");
    expect(url.searchParams.get("offset")).toBe("10");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("packageShow forwards the dataset id and omits undefined params", async () => {
    const { fetch, calls } = mockFetch(() => json(envelope({ name: "grizzly-bear-population-units" })));
    const client = createClient({ fetch });
    const response = await client.packageShow({ id: "grizzly-bear-population-units" });
    expect(response.result).toMatchObject({ name: "grizzly-bear-population-units" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/3/action/package_show");
    expect(url.searchParams.get("id")).toBe("grizzly-bear-population-units");
    expect(url.searchParams.has("include_datasets")).toBe(false);
  });

  test("sends the CKAN API key header and honors a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json(envelope({ ckan_version: "2.9" })));
    const client = new OrchidClient({
      fetch,
      apiKey: "secret-key",
      baseUrl: "https://cat.data.gov.bc.ca/api/3/",
    });
    await client.statusShow();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://cat.data.gov.bc.ca");
    expect(url.pathname).toBe("/api/3/action/status_show");
    expect(calls[0]?.headers.get("X-CKAN-API-Key")).toBe("secret-key");
  });

  test("resourceSearch serializes every query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(envelope({ count: 0, results: [] })));
    const client = new OrchidClient({ fetch });
    await client.resourceSearch({ query: "format:csv", order_by: "name", offset: 0, limit: 25 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("query")).toBe("format:csv");
    expect(url.searchParams.get("order_by")).toBe("name");
    expect(url.searchParams.get("offset")).toBe("0");
    expect(url.searchParams.get("limit")).toBe("25");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ success: false }, 429, { "Retry-After": "0" }) : json(envelope(["tag-a"]))
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const response = await client.tagList();
    expect(response.result).toEqual(["tag-a"]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ success: false, error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.tagList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ success: false, error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ success: false }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.organizationShow()).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.packageList()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller supplied signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.packageList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and traversal paths", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/action/status_show")).toThrow("Unsupported protocol");
    const safe = new OrchidClient({ baseUrl: "https://example.test/api/3" });
    expect(() => safe.buildUrl("/action/../admin")).toThrow("Invalid endpoint path");
    expect(() => safe.buildUrl("//evil.test/action")).toThrow("Invalid endpoint path");
    expect(() => safe.buildUrl("action/status_show")).toThrow("Invalid endpoint path");
  });

  test("rejects CRLF header injection before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json(envelope({})));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nX-Injected: 1" } });
    await expect(client.statusShow()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(keys).toEqual(specOperations());
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("status_show handler executes the SDK call through the server", async () => {
    const { fetch, calls } = mockFetch(() => json(envelope({ ckan_version: "2.9.5" })));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("status_show", {});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toMatchObject({
      result: { ckan_version: "2.9.5" },
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/3/action/status_show");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ success: false }, 401));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const search = tools.find((entry) => entry.name === "package_search");
    if (!search) {
      throw new Error("package_search tool missing");
    }
    const invalid = await search.handler({ limit: 1 });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text.startsWith("Invalid input:")).toBe(true);
    const failure = await search.handler({ q: "Okanagan Lake" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("every tool handler reaches its own endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json(envelope([])));
    const client = new OrchidClient({ fetch });
    const seen = new Set<string>();
    for (const tool of createMcpTools(client)) {
      const result = await tool.handler({});
      expect(result.isError).toBeUndefined();
      const url = new URL(calls[calls.length - 1]?.url ?? "");
      seen.add(url.pathname);
      expect(url.pathname).toBe(`/api/3${tool.path}`);
    }
    expect(seen.size).toBe(SDK_ENDPOINTS.length);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(envelope([]))).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
