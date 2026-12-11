import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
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

const AUTH = { authToken: "jwt-token", projectId: "space-guid" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(47);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(47);
    expect(keys).toContain("POST /containers/groups/{name_or_id}/maproute");
    expect(keys).toContain("GET /containers/{id}/status");
    expect(keys).toContain("PUT /registry/namespaces/{namespace}");
    expect(keys).toContain("POST /volumes/{name}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("sends auth headers and hits the version endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ ApiVersion: "3.0.0", Version: "3.0.0" }));
    const client = new OrchidClient({ fetch, ...AUTH });
    const version = await client.call("getVersion");
    expect(version).toEqual({ ApiVersion: "3.0.0", Version: "3.0.0" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.toString()).toBe("https://containers-api.ng.bluemix.net/v3/containers/version");
    expect(calls[0]?.headers.get("X-Auth-Token")).toBe("jwt-token");
    expect(calls[0]?.headers.get("X-Auth-Project-Id")).toBe("space-guid");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("encodes path parameters and forwards query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ NameOrId: "web", Status: "RUNNING" }));
    const client = createClient({ fetch, ...AUTH });
    const status = await client.call("getContainerStatus", { path: { id: "web container/1" } });
    expect(status).toEqual({ NameOrId: "web", Status: "RUNNING" });
    expect(calls[0]?.url.pathname).toBe("/v3/containers/web%20container%2F1/status");
  });

  test("serializes JSON bodies and sets Content-Type", async () => {
    const { fetch, calls } = mockFetch(() => json({ Id: "abc", mem: 256 }, 201));
    const client = new OrchidClient({ fetch, ...AUTH });
    const created = await client.call("createContainer", {
      query: { name: "web" },
      body: { Image: "registry.ng.bluemix.net/ns/img", Memory: 256 },
    });
    expect(created).toEqual({ Id: "abc", mem: 256 });
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url.searchParams.get("name")).toBe("web");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(call?.body))).toEqual({
      Image: "registry.ng.bluemix.net/ns/img",
      Memory: 256,
    });
  });

  test("uses the tar content type when building an image", async () => {
    const { fetch, calls } = mockFetch(() => json({ stream: "Successfully built" }));
    const client = new OrchidClient({ fetch, ...AUTH });
    await client.call("buildImage", { query: { t: "registry.ng.bluemix.net/ns/img:1", q: true }, body: "tarball-bytes" });
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/tar");
    expect(calls[0]?.url.searchParams.get("t")).toBe("registry.ng.bluemix.net/ns/img:1");
    expect(calls[0]?.url.searchParams.get("q")).toBe("true");
  });

  test("drops query parameters the operation does not declare", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, ...AUTH });
    await client.call("listImages", { query: { name: "ignored" } });
    expect(calls[0]?.url.search).toBe("");
    expect(client.queryParams("listImages")).toEqual([]);
    expect(client.pathParams("inspectVolume")).toEqual(["name"]);
  });

  test("rejects unknown operations", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.call("doesNotExist")).rejects.toThrow("Unknown operation");
  });

  test("handles empty 204 responses", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, ...AUTH });
    await expect(client.call("deleteContainer", { path: { name_or_id: "web" } })).resolves.toBeNull();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("listImages")).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("listImages").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.call("getNamespace")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.call("getTlsKey")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects headers containing CRLF sequences", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nInjected: 1" } });
    await expect(client.call("getVersion")).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects non-http protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/containers/json")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient({});
    expect(() => httpsClient.buildUrl("/containers/{id}/status")).toThrow("Missing path parameter: id");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.call("getVersion", { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(47);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(47);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected_field: true }).success).toBe(false);
    }
  });

  test("get_version handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ Version: "3.0.0" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_version");
    if (!tool) {
      throw new Error("get_version tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"Version\":\"3.0.0\"}");
    expect(calls[0]?.url.pathname).toBe("/v3/containers/version");
  });

  test("path-parameter tools validate input and report HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));

    const invalid = await server.callTool("inspect_volume", {});
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);

    const failure = await server.callTool("inspect_volume", { name: "data" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
    expect(calls[0]?.url.pathname).toBe("/v3/volumes/data/json");
  });

  test("namespace tool rejects invalid namespace names", async () => {
    const { fetch } = mockFetch(() => json({ namespace: "my_ns" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const tooShort = await server.callTool("set_namespace", { namespace: "abc" });
    expect(tooShort.isError).toBe(true);
    const uppercase = await server.callTool("set_namespace", { namespace: "MyNamespace" });
    expect(uppercase.isError).toBe(true);
    const valid = await server.callTool("set_namespace", { namespace: "my_namespace" });
    expect(valid.isError).toBeUndefined();
  });

  test("unknown tools return an error result and listTools matches the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(47);
  });
});
