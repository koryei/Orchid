import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  TechPortClient,
  createClient,
  type FetchLike,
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

const sampleProject = {
  id: 1234,
  title: "Advanced Solar Sail",
  acronym: "ASS",
  status: "Active",
  lastUpdated: "2024-05-01",
  leadOrganization: { acronym: "GSFC", city: "Greenbelt", name: "Goddard", state: "MD" },
  primaryTas: [{ id: 1, code: "TX01", name: "Propulsion" }],
  libraryItems: [
    {
      id: 9,
      title: "Final report",
      type: "Document",
      files: [{ id: 1, size: "1024", url: "https://techport.nasa.gov/file/1" }],
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /api",
      "GET /api/projects/{id}{.format}",
      "GET /api/projects{.format}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.method === "GET" && entry.operationId.length > 0)).toBe(
      true
    );
  });
});

describe("TechPortClient", () => {
  test("getApiSpec hits /api and returns the specification document", async () => {
    const spec = { openapi: "3.0.0", info: { title: "TechPort" } };
    const { fetch, calls } = mockFetch(() => json(spec));
    const client = new TechPortClient({ fetch });
    const result = await client.getApiSpec();
    expect(result).toEqual(spec);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://techport.nasa.gov/api");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getProject builds the dotted format path and typed payload", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleProject));
    const client = createClient({ fetch });
    const project = (await client.getProject(1234, "json")) as typeof sampleProject;
    expect(project.title).toBe("Advanced Solar Sail");
    expect(project.primaryTas[0]?.code).toBe("TX01");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/projects/1234.json");
    expect(url.searchParams.get("format")).toBe("json");
  });

  test("getProject returns raw XML text for the xml format", async () => {
    const { fetch, calls } = mockFetch(
      () =>
        new Response("<project><id>1234</id></project>", {
          status: 200,
          headers: { "Content-Type": "application/xml" },
        })
    );
    const client = new TechPortClient({ fetch });
    const result = await client.getProject(1234, "xml");
    expect(result).toBe("<project><id>1234</id></project>");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/projects/1234.xml");
  });

  test("listProjects sends updatedSince and format query parameters", async () => {
    const listing = [{ id: 1234, lastUpdated: "2024-05-01" }];
    const { fetch, calls } = mockFetch(() => json(listing));
    const client = new TechPortClient({ fetch, baseUrl: "https://example.test/techport/" });
    const projects = await client.listProjects("2024-01-01", "json");
    expect(projects).toEqual(listing);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/techport/api/projects.json");
    expect(url.searchParams.get("updatedSince")).toBe("2024-01-01");
  });

  test("rejects path traversal, invalid ids, formats and dates", async () => {
    const client = new TechPortClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/api/projects/{id}{.format}", { id: "../secret", format: "json" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/api/projects/{id}{.format}", { format: "json" })).toThrow(
      "Missing required path parameter"
    );
    await expect(client.getProject(0)).rejects.toThrow("Invalid project id");
    await expect(client.getProject(1, "yaml" as "json")).rejects.toThrow("Unsupported format");
    await expect(client.listProjects("01/01/2024")).rejects.toThrow("ISO 8601 full-date");
  });

  test("rejects unsupported protocols", () => {
    expect(() => new TechPortClient({ baseUrl: "ftp://example.test" }).buildUrl("/api")).toThrow(
      "Unsupported protocol"
    );
    expect(new TechPortClient({ baseUrl: "https://example.test/api" }).buildUrl("/api").toString()).toBe(
      "https://example.test/api/api"
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(sampleProject)
    );
    const client = new TechPortClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getProject(1234)).resolves.toBeDefined();
    expect(calls).toHaveLength(2);

    const failing = mockFetch(() => json({ message: "down" }, 503));
    const error = await new TechPortClient({ fetch: failing.fetch, baseDelayMs: 1, maxRetries: 1 })
      .getProject(1234)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(failing.calls).toHaveLength(2);
  });

  test("does not retry 4xx errors and rejects malformed JSON", async () => {
    const notFound = mockFetch(() => json({ message: "missing" }, 404));
    await expect(
      new TechPortClient({ fetch: notFound.fetch, maxRetries: 3 }).getProject(99)
    ).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    await expect(
      new TechPortClient({ fetch: broken.fetch, maxRetries: 0 }).getApiSpec()
    ).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers, aborts on signal and rejects CRLF injection", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new TechPortClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.getApiSpec({ signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");

    const injected = new TechPortClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(injected.getApiSpec()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_api_spec handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ openapi: "3.0.0" }));
    const tools = createMcpTools(new TechPortClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_api_spec");
    if (!tool) {
      throw new Error("get_api_spec tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"openapi\":\"3.0.0\"}");
  });

  test("list_projects validates input and returns the listing", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: 7, lastUpdated: "2024-02-02" }]));
    const server = createMcpServer(new TechPortClient({ fetch }));
    const invalid = await server.callTool("list_projects", { updatedSince: "yesterday" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("list_projects", { updatedSince: "2024-01-01" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("[{\"id\":7,\"lastUpdated\":\"2024-02-02\"}]");
  });

  test("get_project reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new TechPortClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_project", { id: 1234 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new TechPortClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-nasa.gov-asteroids-neows-3.4.0-openapi");
    expect(server.version).toBe("3.4.0");
  });
});
