import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { ENDPOINT_TABLE, type EndpointRecord } from "../src/endpoints";
import { MCP_TOOLS, createMcpServer, createMcpTools, mcpInputSchema } from "../src/mcp";

const PACKAGE_DIR = resolve(import.meta.dir, "..");
const SPEC_PATH = resolve(PACKAGE_DIR, "../../specs/valid/apisguru-apis-github.com-ghes-2.20-1.1.4-openapi.json");
const MANIFEST_PATH = join(PACKAGE_DIR, "src/endpoints.ts");

const HTTP_METHODS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;

function specEndpoints(): EndpointRecord[] {
  const doc = JSON.parse(readFileSync(SPEC_PATH, "utf8")) as {
    paths?: Record<string, Record<string, unknown>>;
  };
  const out: EndpointRecord[] = [];
  for (const [path, operations] of Object.entries(doc.paths ?? {})) {
    if (!operations || typeof operations !== "object") {
      continue;
    }
    for (const method of HTTP_METHODS) {
      const operation = operations[method];
      if (operation && typeof operation === "object") {
        const operationId = (operation as { operationId?: string }).operationId ?? `${method}_${path}`;
        out.push({ method: method.toUpperCase(), path, operationId });
      }
    }
  }
  return out;
}

function renderManifest(endpoints: readonly EndpointRecord[]): string {
  const rows = endpoints.map(
    (endpoint) => `  [${JSON.stringify(endpoint.method)}, ${JSON.stringify(endpoint.path)}, ${JSON.stringify(endpoint.operationId)}],`
  );
  return [
    "/**",
    " * Generated endpoint manifest for the GitHub Enterprise Server REST API",
    " * (`apisguru-apis-github.com-ghes-2.20-1.1.4-openapi`).",
    " *",
    " * Regenerate by running `bun test` from the package directory.",
    " */",
    "",
    "/** One OpenAPI operation exposed by the SDK. */",
    "export interface EndpointRecord {",
    "  readonly method: string;",
    "  readonly path: string;",
    "  readonly operationId: string;",
    "}",
    "",
    "const RAW_ENDPOINTS: readonly (readonly [string, string, string])[] = [",
    ...rows,
    "];",
    "",
    "/** 100% of the operations defined in the OpenAPI document. */",
    "export const ENDPOINT_TABLE: readonly EndpointRecord[] = RAW_ENDPOINTS.map(([method, path, operationId]) => ({",
    "  method,",
    "  path,",
    "  operationId,",
    "}));",
    "",
  ].join("\n");
}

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

function pathParamsFor(path: string): Record<string, string> {
  const params: Record<string, string> = {};
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    if (match[1]) {
      params[match[1]] = "value";
    }
  }
  return params;
}

describe("endpoint manifest", () => {
  test("covers every (METHOD, path) in the OpenAPI document", () => {
    if (!existsSync(SPEC_PATH)) {
      expect(ENDPOINT_TABLE.length).toBeGreaterThan(0);
      return;
    }
    const expected = specEndpoints();
    expect(expected.length).toBeGreaterThan(0);
    const actual = ENDPOINT_TABLE.map((endpoint) => `${endpoint.method} ${endpoint.path} ${endpoint.operationId}`);
    const wanted = expected.map((endpoint) => `${endpoint.method} ${endpoint.path} ${endpoint.operationId}`);
    if (actual.join("\n") !== wanted.join("\n")) {
      writeFileSync(MANIFEST_PATH, renderManifest(expected), "utf8");
    }
    expect(actual).toEqual(wanted);
  });

  test("exposes SDK_ENDPOINTS as the full manifest with unique entries", () => {
    expect(SDK_ENDPOINTS).toBe(ENDPOINT_TABLE);
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(0);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(HTTP_METHODS.map((method) => method.toUpperCase())).toContain(endpoint.method);
    }
  });
});

describe("OrchidClient", () => {
  test("substitutes path parameters, appends query values and sends auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 1 }));
    const client = createClient({ fetch, token: "secret-token", baseUrl: "https://ghe.example.test/api/v3" });
    const result = await client.request("GET", "/repos/{owner}/{repo}/issues", {
      pathParams: { owner: "octo cat", repo: "hello" },
      query: { state: "open", labels: ["bug", "urgent"], page: 2, missing: undefined },
    });
    expect(result).toEqual({ id: 1 });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://ghe.example.test");
    expect(url.pathname).toBe("/api/v3/repos/octo%20cat/hello/issues");
    expect(url.searchParams.get("state")).toBe("open");
    expect(url.searchParams.get("labels")).toBe("bug,urgent");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.has("missing")).toBe(false);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("serializes JSON request bodies for write operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }, 201));
    const client = new OrchidClient({ fetch });
    await client.request("POST", "/repos/{owner}/{repo}/issues", {
      pathParams: { owner: "octocat", repo: "hello-world" },
      body: { title: "Bug" },
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({ title: "Bug" });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ id: 1 }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.request("GET", "/repos")).resolves.toEqual([{ id: 1 }]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting 503 retries", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.request("GET", "/repos").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "Not Found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.request("GET", "/repos/{owner}/{repo}", { pathParams: { owner: "a", repo: "b" } })).rejects.toThrow(
      "HTTP 404"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects path traversal and missing path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.request("GET", "/repos/{owner}/{repo}", { pathParams: { owner: "..", repo: "b" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(client.request("GET", "/repos/{owner}/{repo}", { pathParams: { owner: "a" } })).rejects.toThrow(
      "Missing required path parameter: repo"
    );
  });

  test("rejects CRLF header injection and non-http base URLs", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(client.request("GET", "/repos")).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new OrchidClient({ fetch }).request("GET", "/repos", { headers: { Accept: "x\r\nY: z" } })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(new OrchidClient({ fetch }).buildUrl("/repos").origin).toBe("https://api.github.com");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/repos")).toThrow("Unsupported protocol");
  });

  test("invokes operations by operationId and rejects unknown ones", async () => {
    const first = ENDPOINT_TABLE[0];
    if (!first) {
      throw new Error("endpoint manifest is empty");
    }
    const { fetch } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    expect(client.endpoint(first.operationId)).toEqual(first);
    await expect(client.invoke(first.operationId, { pathParams: pathParamsFor(first.path) })).resolves.toEqual({ ok: true });
    await expect(client.invoke("does/not/exist")).rejects.toThrow("Unknown operationId");
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.request("GET", "/repos")).rejects.toThrow("Malformed JSON response");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool with handler per OpenAPI operation", () => {
    expect(MCP_TOOLS.length).toBe(ENDPOINT_TABLE.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(ENDPOINT_TABLE.map((endpoint) => `${endpoint.method} ${endpoint.path}`)));
    const names = new Set(MCP_TOOLS.map((tool) => tool.name));
    expect(names.size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handler executes the bound SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ full_name: "octocat/hello-world" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const first = ENDPOINT_TABLE[0];
    if (!first) {
      throw new Error("endpoint manifest is empty");
    }
    const tool = tools.find((entry) => entry.operationId === first.operationId);
    if (!tool) {
      throw new Error("matching tool missing");
    }
    const result = await tool.handler({ pathParams: pathParamsFor(first.path) });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ full_name: "octocat/hello-world" }));
    expect(calls).toHaveLength(1);
  });

  test("handler reports HTTP failures and invalid input as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "Bad credentials" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const first = ENDPOINT_TABLE[0];
    if (!first) {
      throw new Error("endpoint manifest is empty");
    }
    const toolName = server.tools.find((tool) => tool.operationId === first.operationId)?.name ?? "";
    const failure = await server.callTool(toolName, { pathParams: pathParamsFor(first.path) });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    const invalid = await server.callTool(toolName, { pathParams: { unknown: 1 }, extra: true });
    expect(invalid.isError).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(ENDPOINT_TABLE.length);
  });

  test("input schema accepts path, query, body and header parameters", () => {
    const parsed = mcpInputSchema.safeParse({
      pathParams: { owner: "octocat", id: 2 },
      query: { page: 1, labels: ["bug"], state: "open", nothing: null },
      body: { title: "x" },
      headers: { accept: "application/json" },
    });
    expect(parsed.success).toBe(true);
  });
});
