import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

function pathOf(call: Recorded | undefined): string {
  return new URL(call?.url ?? "http://redhat.local/").pathname;
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(21);
    expect(new Set(keys).size).toBe(21);
    expect(keys).toContain("GET /api/patch/v1/advisories");
    expect(keys).toContain("DELETE /api/patch/v1/systems/{inventory_id}");
    expect(keys).toContain("GET /api/patch/v1/systems/{inventory_id}");
    expect(keys).toContain("GET /api/patch/v1/packages/");
    expect(keys).toContain("POST /api/patch/v1/views/advisories/systems");
    expect(keys).toContain("POST /api/patch/v1/views/systems/advisories");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAdvisories forwards paging, sort, search, tags and filters", async () => {
    const payload = { data: [{ id: "RHSA-2023:1" }], meta: { total_items: 1 }, links: { first: "/a" } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.listAdvisories({
      limit: 10,
      offset: 5,
      sort: "public_date",
      search: "kernel",
      tags: ["env:prod", "team:core"],
      filter: { id: "RHSA-2023:1", "filter[severity]": "2" },
    });
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("http://redhat.local");
    expect(url.pathname).toBe("/api/patch/v1/advisories");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("offset")).toBe("5");
    expect(url.searchParams.get("sort")).toBe("public_date");
    expect(url.searchParams.get("search")).toBe("kernel");
    expect(url.searchParams.getAll("tags")).toEqual(["env:prod", "team:core"]);
    expect(url.searchParams.get("filter[id]")).toBe("RHSA-2023:1");
    expect(url.searchParams.get("filter[severity]")).toBe("2");
  });

  test("path parameters are encoded and required", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { id: "x" } }));
    const client = new OrchidClient({ fetch });
    await client.detailAdvisory("RHSA-2023:1/weird id");
    expect(pathOf(calls[0])).toBe("/api/patch/v1/advisories/RHSA-2023%3A1%2Fweird%20id");
    expect(() => client.buildUrl("/api/patch/v1/advisories/{advisory_id}")).not.toThrow();
  });

  test("latestPackage hits the package detail path", async () => {
    const payload = { data: { attributes: { name: "kernel", version: "5.14" }, id: "kernel", type: "package" } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.latestPackage("kernel");
    expect(result).toEqual(payload);
    expect(pathOf(calls[0])).toBe("/api/patch/v1/packages/kernel");
  });

  test("packageVersions only sends limit and offset", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [{ evra: "1-1.el8" }] }));
    const client = new OrchidClient({ fetch });
    await client.packageVersions("kernel", { limit: 3, offset: 0, sort: "ignored" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/patch/v1/packages/kernel/versions");
    expect(url.searchParams.get("limit")).toBe("3");
    expect(url.searchParams.get("offset")).toBe("0");
    expect(url.searchParams.has("sort")).toBe(false);
  });

  test("deleteSystem sends DELETE and tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteSystem("inv-1");
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(pathOf(calls[0])).toBe("/api/patch/v1/systems/inv-1");
  });

  test("view endpoints POST a JSON body", async () => {
    const payload = { data: { "inv-1": ["RHSA-2023:1"] } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, headers: { "x-rh-identity": "token" } });
    const result = await client.viewSystemsAdvisories({ systems: ["inv-1"], advisories: ["RHSA-2023:1"] });
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(pathOf(calls[0])).toBe("/api/patch/v1/views/systems/advisories");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("x-rh-identity")).toBe("token");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ systems: ["inv-1"], advisories: ["RHSA-2023:1"] });
  });

  test("listPackages keeps the trailing slash of the OpenAPI path", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = new OrchidClient({ fetch });
    await client.listPackages({ sort: "systems_installed" });
    expect(pathOf(calls[0])).toBe("/api/patch/v1/packages/");
  });

  test("repeated tags are appended per entry and empty values are skipped", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = new OrchidClient({ fetch });
    await client.listSystems({ tags: ["a", "b"], search: "", limit: undefined, filter: { stale: undefined } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.getAll("tags")).toEqual(["a", "b"]);
    expect(url.searchParams.has("search")).toBe(false);
    expect(url.searchParams.has("limit")).toBe(false);
    expect(url.searchParams.has("filter[stale]")).toBe(false);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ data: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listSystems()).resolves.toEqual({ data: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listSystems().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.detailSystem("inv-1")).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listSystems()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listSystems({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://redhat.local" });
    expect(() => client.buildUrl("/api/patch/v1/systems")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ data: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.listSystems()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("list_advisories handler executes the SDK call", async () => {
    const payload = { data: [{ id: "RHSA-2023:1" }], meta: { total_items: 1 } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_advisories");
    if (!tool) {
      throw new Error("list_advisories tool missing");
    }
    const result = await tool.handler({ limit: 5, offset: 0, sort: "id" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("sort")).toBe("id");
  });

  test("package_versions handler validates input and forwards paging", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [{ evra: "1-1.el8" }] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("package_versions", { package_name: "kernel", limit: "ten" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("package_versions", { package_name: "kernel", limit: 10 });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/patch/v1/packages/kernel/versions");
    expect(url.searchParams.get("limit")).toBe("10");
  });

  test("delete_system handler reports the deletion", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("delete_system", { inventory_id: "inv-9" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ deleted: true });
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("view_advisories_systems handler validates the nested body", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { "inv-1": ["RHSA-2023:1"] } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("view_advisories_systems", { body: { systems: [1] } });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("view_advisories_systems", { body: { systems: ["inv-1"] } });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ systems: ["inv-1"] });
  });

  test("HTTP failures surface as tool errors with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("list_systems", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const { fetch } = mockFetch(() => json({ data: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(21);
  });
});
