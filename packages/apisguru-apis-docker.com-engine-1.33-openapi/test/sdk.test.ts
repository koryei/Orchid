import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  resolveParams,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(105);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(105);
    expect(keys).toContain("GET /_ping");
    expect(keys).toContain("HEAD /containers/{id}/archive");
    expect(keys).toContain("PUT /containers/{id}/archive");
    expect(keys).toContain("GET /networks/{id}");
    expect(keys).toContain("GET /volumes/{name}");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("exposes one typed method per operation", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const name = endpoint.operationId.charAt(0).toLowerCase() + endpoint.operationId.slice(1);
      expect(typeof (client as unknown as Record<string, unknown>)[name]).toBe("function");
    }
  });
});

describe("OrchidClient", () => {
  test("systemVersion decodes JSON and targets /version", async () => {
    const { fetch, calls } = mockFetch(() => json({ Version: "17.09.0", ApiVersion: "1.33" }));
    const client = new OrchidClient({ fetch, baseUrl: "http://127.0.0.1:2375/v1.33" });
    const version = await client.systemVersion();
    expect(version.ApiVersion).toBe("1.33");
    expect(calls[0]?.url).toBe("http://127.0.0.1:2375/v1.33/version");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are interpolated and excluded from the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ Id: "abc", Name: "/web" }));
    const client = new OrchidClient({ fetch, baseUrl: "http://127.0.0.1:2375/v1.33" });
    await client.containerInspect({ id: "web 1", size: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1.33/containers/web%201/json");
    expect(url.searchParams.get("size")).toBe("true");
    expect(url.searchParams.has("id")).toBe(false);
  });

  test("containerCreate sends a JSON body and query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ Id: "e90e34656806", Warnings: [] }, 201));
    const client = createClient({ fetch, baseUrl: "http://127.0.0.1:2375/v1.33" });
    const created = await client.containerCreate(
      { name: "web" },
      { body: { Image: "nginx:alpine", Cmd: ["nginx"] } }
    );
    expect(created.Id).toBe("e90e34656806");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1.33/containers/create");
    expect(url.searchParams.get("name")).toBe("web");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ Image: "nginx:alpine", Cmd: ["nginx"] });
  });

  test("DELETE image endpoint and HEAD archive endpoint use the right verbs", async () => {
    const { fetch, calls } = mockFetch(() => json([{ Deleted: "sha256:1" }]));
    const client = createClient({ fetch, baseUrl: "http://127.0.0.1:2375/v1.33" });
    await client.imageDelete({ name: "sha256:1", force: true });
    await client.containerArchiveInfo({ id: "c1", path: "/etc" });
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1.33/images/sha256%3A1");
    expect(calls[1]?.method).toBe("HEAD");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("path")).toBe("/etc");
  });

  test("plain-text responses are returned verbatim", async () => {
    const { fetch } = mockFetch(() => new Response("OK", { status: 200 }));
    const client = createClient({ fetch, baseUrl: "http://127.0.0.1:2375/v1.33" });
    await expect(client.systemPing()).resolves.toBe("OK");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ Version: "1" })
    );
    const client = createClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.systemVersion()).resolves.toEqual({ Version: "1" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError with the parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "daemon down" }, 503));
    const client = createClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.systemInfo().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "daemon down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "no such container" }, 404));
    const client = createClient({ fetch, maxRetries: 3 });
    await expect(client.containerInspect({ id: "missing" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = createClient({ fetch, maxRetries: 0 });
    await expect(client.systemVersion()).rejects.toThrow("Malformed JSON response");
  });

  test("missing path parameter throws before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await expect(client.containerInspect({})).rejects.toThrow("Missing path parameter: id");
    expect(calls).toHaveLength(0);
  });

  test("resolveParams splits placeholders from query values", () => {
    const { path, query } = resolveParams("/containers/{id}/archive", { id: "abc", path: "/etc" });
    expect(path).toBe("/containers/abc/archive");
    expect(query).toEqual({ path: "/etc" });
  });

  test("rejects non-HTTP base URLs", () => {
    const client = createClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/version")).toThrow("Unsupported protocol");
  });

  test("blocks CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = createClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.systemVersion()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = createClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.systemVersion({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("registry auth header is forwarded", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch, registryAuth: "eyJ1c2VybmFtZSI6ICJ4In0=" });
    await client.imagePush({ name: "repo/app", tag: "latest" });
    expect(calls[0]?.headers.get("X-Registry-Auth")).toBe("eyJ1c2VybmFtZSI6ICJ4In0=");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(105);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(105);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("path-parameter tools reject empty values through Zod", async () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "ContainerInspect");
    if (!tool) {
      throw new Error("container_inspect tool missing");
    }
    const result = await tool.handler({ id: "" });
    expect(result.isError).toBe(true);
  });

  test("system_version handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ Version: "17.09.0" }));
    const tools = createMcpTools(createClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "system_version");
    if (!tool) {
      throw new Error("system_version tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"Version\":\"17.09.0\"}");
  });

  test("container_start handler forwards path parameter", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 204 }));
    const server = createMcpServer(createClient({ fetch, baseUrl: "http://127.0.0.1:2375/v1.33" }));
    const result = await server.callTool("container_start", { id: "web" });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1.33/containers/web/start");
  });

  test("HTTP failures are reported as tool errors with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ message: "no such container" }, 404));
    const server = createMcpServer(createClient({ fetch }));
    const failure = await server.callTool("container_inspect", { id: "missing" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(createClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(105);
  });
});
