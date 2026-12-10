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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique method/path pair", () => {
    expect(SDK_ENDPOINTS.length).toBe(98);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /projects");
    expect(keys).toContain("DELETE /timeentries/{number}");
    expect(keys).toContain("POST /mileages/approve");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getAllProjects sends auth headers and maps cursor/filter query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ cursor: "234", items: [{ number: 1 }] }));
    const client = new OrchidClient({
      fetch,
      appSecretToken: "app-secret",
      agreementGrantToken: "grant-token",
    });
    const result = await client.getAllProjects({ cursor: "234", filter: "name$eq:Joe" });
    expect(result).toEqual({ cursor: "234", items: [{ number: 1 }] });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://apis.e-conomic.com");
    expect(url.pathname).toBe("/api/v20.0.0/projects");
    expect(url.searchParams.get("Cursor")).toBe("234");
    expect(url.searchParams.get("Filter")).toBe("name$eq:Joe");
    expect(calls[0]?.headers.get("X-AppSecretToken")).toBe("app-secret");
    expect(calls[0]?.headers.get("X-AgreementGrantToken")).toBe("grant-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getProjectById substitutes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ number: 42, name: "Alpha" }));
    const client = createClient({ fetch });
    const project = await client.getProjectById(42);
    expect(project).toEqual({ number: 42, name: "Alpha" });
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v20.0.0/projects/42");
  });

  test("createTimeEntry posts a JSON body with content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ number: 7 }, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createTimeEntry({ projectNumber: 1, activityNumber: 2 });
    expect(created).toEqual({ number: 7 });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ projectNumber: 1, activityNumber: 2 }));
  });

  test("approveTimeEntries posts the numbers collection to /timeentries/approve", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.approveTimeEntries([1, 2, 3]);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v20.0.0/timeentries/approve");
    expect(calls[0]?.body).toBe(JSON.stringify({ numbers: [1, 2, 3] }));
  });

  test("getAllowedActivities sends both query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([{ number: 1 }]));
    const client = new OrchidClient({ fetch });
    const allowed = await client.getAllowedActivities(3, 9);
    expect(allowed).toEqual([{ number: 1 }]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v20.0.0/activities/allowed");
    expect(url.searchParams.get("employeeNumber")).toBe("3");
    expect(url.searchParams.get("projectNumber")).toBe("9");
  });

  test("getNumberOfProjects decodes a bare integer payload", async () => {
    const { fetch } = mockFetch(() => json(2056));
    const client = new OrchidClient({ fetch });
    await expect(client.getNumberOfProjects()).resolves.toBe(2056);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ items: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getAllMileageEntries()).resolves.toEqual({ items: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getProjectById(1).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getEmployeeById(1)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getAllProjects()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getAllProjects({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/projects")).toThrow("Unsupported protocol");
    const ok = new OrchidClient({ baseUrl: "https://example.test/api" });
    expect(() => ok.buildUrl("/projects/{number}")).toThrow("Missing path parameter: number");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getAllProjects()).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(98);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(98);
    expect(keys).toContain("GET /projects");
    expect(keys).toContain("POST /timeentries/approve");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_all_projects handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ cursor: "1", items: [{ number: 5 }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_all_projects");
    if (!tool) {
      throw new Error("get_all_projects tool missing");
    }
    const result = await tool.handler({ filter: "name$like:Al" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ cursor: "1", items: [{ number: 5 }] }));
  });

  test("get_project_by_id validates the number and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_project_by_id", { number: "not-a-number" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_project_by_id", { number: 9 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create_project forwards the body to POST /projects", async () => {
    const { fetch, calls } = mockFetch(() => json({ number: 11 }, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("create_project", {
      body: { name: "New", projectGroupNumber: 1 },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ number: 11 }));
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe(JSON.stringify({ name: "New", projectGroupNumber: 1 }));
  });

  test("required query parameters are enforced by the schema", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const missing = await server.callTool("get_allowed_activities", { employeeNumber: 1 });
    expect(missing.isError).toBe(true);
    const both = await server.callTool("get_allowed_activities", { employeeNumber: 1, projectNumber: 2 });
    expect(both.isError).toBeUndefined();
  });

  test("delete_time_entry_by_id hits DELETE and tolerates empty bodies", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("delete_time_entry_by_id", { number: 3 });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v20.0.0/timeentries/3");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(98);
  });
});
