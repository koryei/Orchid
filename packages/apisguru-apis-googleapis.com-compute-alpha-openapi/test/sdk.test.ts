import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ComputeClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, toolNameFor } from "../src/mcp";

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

const BASE = "https://compute.googleapis.com/compute/alpha";

describe("endpoint manifest", () => {
  test("resolves nested paths from the compact trie", () => {
    const byId = new Map(SDK_ENDPOINTS.map((entry) => [entry.operationId, entry]));
    expect(byId.get("compute.projects.get")).toEqual({
      method: "GET",
      path: "/projects/{project}",
      operationId: "compute.projects.get",
    });
    const operation = byId.get("compute.globalOrganizationOperations.delete");
    expect(operation?.method).toBe("DELETE");
    expect(operation?.path).toBe("/locations/global/operations/{operation}");
    expect(byId.get("compute.firewallPolicies.setIamPolicy")?.method).toBe("POST");
    expect(byId.get("compute.firewallPolicies.patch")?.path).toBe(
      "/locations/global/firewallPolicies/{firewallPolicy}"
    );
  });
});

describe("ComputeClient", () => {
  test("getProject calls the typed endpoint with the default base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "demo", id: "42" }));
    const client = new ComputeClient({ fetch });
    const project = await client.getProject("demo");
    expect(project).toEqual({ name: "demo", id: "42" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/projects/demo`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("call() forwards query parameters and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [] }));
    const client = createClient({ fetch });
    await client.call("compute.firewallPolicies.get", {
      path: { firewallPolicy: "644441290" },
      query: { maxResults: 10, filter: "name = demo", returnPartialSuccess: true, skip: undefined },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/compute/alpha/locations/global/firewallPolicies/644441290");
    expect(url.searchParams.get("maxResults")).toBe("10");
    expect(url.searchParams.get("filter")).toBe("name = demo");
    expect(url.searchParams.get("returnPartialSuccess")).toBe("true");
    expect(url.searchParams.has("skip")).toBe(false);
  });

  test("call() serialises JSON bodies for POST operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ kind: "compute#operation" }));
    const client = new ComputeClient({ fetch, accessToken: "test-token" });
    await client.call("compute.firewallPolicies.insert", {
      query: { parentId: "organizations/1" },
      body: { name: "policy", displayName: "Policy" },
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "policy", displayName: "Policy" });
  });

  test("rejects path traversal and unknown operations", async () => {
    const client = new ComputeClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.call("compute.projects.get", { path: { project: "../secret" } })).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(client.call("compute.projects.get", { path: { project: "a/b" } })).rejects.toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.endpoint("compute.nope.nope")).toThrow("Unknown operation");
    expect(() => client.buildUrl("/projects/{project}", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and foreign origins", () => {
    expect(() => new ComputeClient({ baseUrl: "ftp://example.test" }).buildUrl("/projects")).toThrow(
      "Unsupported protocol"
    );
    expect(new ComputeClient({ baseUrl: "https://example.test/api" }).buildUrl("/projects").toString()).toBe(
      "https://example.test/api/projects"
    );
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new ComputeClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getProject("demo")).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new ComputeClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getProject("demo").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "missing" }, 404));
    const client = new ComputeClient({ fetch, maxRetries: 3 });
    await expect(client.getProject("demo")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ComputeClient({ fetch, maxRetries: 0 });
    await expect(client.getProject("demo")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new ComputeClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" }, maxRetries: 0 }).getProject("demo")
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new ComputeClient({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).getProject("demo")
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ComputeClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getProject("demo", { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("builds one tool per endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ path: { project: "demo" } }).success).toBe(true);
    }
    expect(toolNameFor("compute.instanceGroupManagers.aggregatedList")).toBe(
      "instance_group_managers_aggregated_list"
    );
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ kind: "compute#project", id: "1" }));
    const tools = createMcpTools(new ComputeClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "compute.projects.get");
    if (!tool) {
      throw new Error("projects get tool missing");
    }
    const result = await tool.handler({ path: { project: "demo" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"kind\":\"compute#project\",\"id\":\"1\"}");
    expect(calls[0]?.url).toBe(`${BASE}/projects/demo`);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new ComputeClient({ fetch, maxRetries: 0 }));
    const name = toolNameFor("compute.projects.get");
    const invalid = await server.callTool(name, { path: { project: "../secret" } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missing = await server.callTool(name, { extra: true });
    expect(missing.isError).toBe(true);
    const failure = await server.callTool(name, { path: { project: "demo" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new ComputeClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-compute-alpha-openapi");
    expect(server.version).toBe("alpha");
  });
});
