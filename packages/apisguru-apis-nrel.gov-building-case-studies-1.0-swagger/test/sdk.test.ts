import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CLIMATE_REGIONS,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type JsonValue,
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

function xml(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/xml" } });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /project.{output_format}",
      "GET /project/{project_id}.{output_format}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listProjects builds the templated path and forwards every filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ result: [] }));
    const client = createClient({ fetch, apiKey: "client-key" });
    const result = await client.listProjects({
      outputFormat: "json",
      search: "zero energy",
      portal: "doe",
      page: 2,
      city: "Denver",
      province: "CO",
      region: "263",
    });
    expect(result).toEqual({ result: [] });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe("/api/building-case-studies/project.json");
    expect(url.searchParams.get("api_key")).toBe("client-key");
    expect(url.searchParams.get("search")).toBe("zero energy");
    expect(url.searchParams.get("portal")).toBe("doe");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("city")).toBe("Denver");
    expect(url.searchParams.get("province")).toBe("CO");
    expect(url.searchParams.get("region")).toBe("263");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json, application/xml;q=0.9");
  });

  test("listProjects defaults to xml and the DEMO_KEY when no key is configured", async () => {
    const { fetch, calls } = mockFetch(() => xml("<projects><project id=\"1\"/></projects>"));
    const client = new OrchidClient({ fetch });
    const body = await client.listProjects();
    expect(body).toBe("<projects><project id=\"1\"/></projects>");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/building-case-studies/project.xml");
    expect(url.searchParams.get("api_key")).toBe("DEMO_KEY");
  });

  test("getProject interpolates the project id and honours a per-call key", async () => {
    const payload = { project_id: 42, name: "NREL Research Support Facility" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getProject<JsonValue>({ projectId: 42, apiKey: "call-key" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/building-case-studies/project/42.json");
    expect(url.searchParams.get("api_key")).toBe("call-key");
  });

  test("getProject rejects non-positive identifiers before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getProject({ projectId: 0 })).rejects.toThrow("Invalid project id");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ result: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listProjects({ outputFormat: "json" })).resolves.toEqual({ result: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listProjects().catch((err: unknown) => err);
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
    await expect(client.getProject({ projectId: 7 })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(
      () => new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getProject({ projectId: 7 })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listProjects({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("blocks unsupported protocols, root escapes and path traversal", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/project.json")
    ).toThrow("Unsupported protocol");
    expect(() =>
      new OrchidClient({ baseUrl: "https://example.test/api" }).buildUrl(
        "/x/%2e%2e/%2e%2e/secrets.json"
      )
    ).toThrow("URL path escapes the API root (SSRF blocked)");
    expect(() =>
      new OrchidClient({ baseUrl: "https://example.test/api" }).buildUrl("/api/../secrets.json")
    ).toThrow("Path traversal blocked");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nX-Evil: 1" } });
    await expect(client.listProjects()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects unknown output formats", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.listProjects({ outputFormat: "yaml" as "json" })).rejects.toThrow(
      "Unsupported output format"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /project.{output_format}",
      "GET /project/{project_id}.{output_format}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_projects handler executes the SDK call with validated filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ result: [{ project_id: 1 }] }));
    const tools = createMcpTools(new OrchidClient({ fetch, apiKey: "mcp-key" }));
    const tool = tools.find((entry) => entry.name === "list_projects");
    if (!tool) {
      throw new Error("list_projects tool missing");
    }
    const result = await tool.handler({ city: "Golden", region: "271", outputFormat: "json" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"result\":[{\"project_id\":1}]}");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/building-case-studies/project.json");
    expect(url.searchParams.get("city")).toBe("Golden");
    expect(url.searchParams.get("region")).toBe("271");
    expect(url.searchParams.get("api_key")).toBe("mcp-key");
  });

  test("get_project handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_project", { projectId: -3 });
    expect(invalid.isError).toBe(true);
    const missing = await server.callTool("get_project", {});
    expect(missing.isError).toBe(true);
    const failure = await server.callTool("get_project", { projectId: 12 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown climate regions are rejected by the schema", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("list_projects", { region: "999" });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
    expect(CLIMATE_REGIONS["263"]).toBe("4A: Mixed - Humid");
  });

  test("unknown tools return an error result and listTools covers both operations", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
    expect(server.name).toBe("apisguru-apis-nrel.gov-building-case-studies-1.0-swagger");
  });
});
