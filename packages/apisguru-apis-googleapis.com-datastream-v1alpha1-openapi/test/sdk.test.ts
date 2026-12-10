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
    const body = typeof init?.body === "string" ? init.body : null;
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

const PARENT = "projects/p/locations/us-east1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(20);
    expect(new Set(keys).size).toBe(20);
    expect(keys).toContain("DELETE /v1alpha1/{name}");
    expect(keys).toContain("POST /v1alpha1/{stream}:fetchErrors");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("datastream."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listStreams encodes the parent path and query parameters", async () => {
    const payload = { streams: [{ name: `${PARENT}/streams/s1`, displayName: "s1" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listStreams({ parent: PARENT, pageSize: 5, filter: "state=RUNNING" });

    expect(result.streams?.[0]?.displayName).toBe("s1");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://datastream.googleapis.com");
    expect(url.pathname).toBe(`/v1alpha1/${PARENT}/streams`);
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("filter")).toBe("state=RUNNING");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createStream posts a JSON body with query flags", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op1", done: false }));
    const client = createClient({ fetch });
    const operation = await client.createStream({
      parent: PARENT,
      streamId: "s1",
      validateOnly: true,
      body: { displayName: "stream-one" },
    });

    expect(operation.name).toBe("operations/op1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("streamId")).toBe("s1");
    expect(url.searchParams.get("validateOnly")).toBe("true");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ displayName: "stream-one" });
  });

  test("deleteStream issues a DELETE and decodes an empty response", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteStream({ name: `${PARENT}/streams/s1`, requestId: "abc" });

    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1alpha1/${PARENT}/streams/s1`);
    expect(url.searchParams.get("requestId")).toBe("abc");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: 429 } }, 429, { "Retry-After": "0" }) : json({ locations: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listLocations({ name: PARENT })).resolves.toEqual({ locations: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting 503 retries", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 503, message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations({ name: PARENT }).catch((err: unknown) => err);

    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503, message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 401 } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.fetchStaticIps({ name: PARENT })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.startBackfillJob({ object: `${PARENT}/objects/o1` }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects path traversal and cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "https://datastream.googleapis.com" });
    expect(() => client.buildUrl("/v1alpha1/{name}", { name: "projects/../../etc/passwd" })).toThrow(
      "Path traversal segment rejected"
    );
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/v1alpha1/{name}", { name: "x" })).toThrow("Unsupported protocol");
    expect(() => client.buildUrl("/v1alpha1/{name}", {})).toThrow("Missing path parameter: name");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(20);
    expect(new Set(keys).size).toBe(20);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ connectionProfiles: [], nextPageToken: "" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "projects_locations_connection_profiles_list");
    if (!tool) {
      throw new Error("connection profiles list tool missing");
    }
    const result = await tool.handler({ parent: PARENT, pageSize: 10 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ connectionProfiles: [], nextPageToken: "" });
    expect(calls).toHaveLength(1);
  });

  test("tool handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 403 } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));

    const invalid = await server.callTool("projects_locations_streams_delete", {});
    expect(invalid.isError).toBe(true);

    const failure = await server.callTool("projects_locations_streams_delete", { name: `${PARENT}/streams/s1` });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(20);
  });
});
