import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type BackendContract,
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

const BACKEND: BackendContract = {
  id: "/backends/5a58bb16a40f7ef2e05bd52d",
  protocol: "http",
  url: "fabric:/mytestapp/mytestservice",
  title: "mytestbackend",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /backends",
      "GET /backends/{backendid}",
      "PUT /backends/{backendid}",
      "PATCH /backends/{backendid}",
      "DELETE /backends/{backendid}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("backendsList forwards OData paging and api-version", async () => {
    const payload = { count: 1, nextLink: "", value: [BACKEND] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.backendsList({ filter: "id eq 'b1'", top: 10, skip: 0 });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/backends");
    expect(url.searchParams.get("$filter")).toBe("id eq 'b1'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("0");
    expect(url.searchParams.get("api-version")).toBe("2017-03-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("backendGet encodes the backend id and sends the api key header", async () => {
    const { fetch, calls } = mockFetch(() => json(BACKEND));
    const client = createClient({ fetch, apiKey: "secret-key", baseUrl: "https://example.test/" });
    const result = await client.backendGet({ backendid: "a/b c" });
    expect(result).toEqual(BACKEND);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/backends/a%2Fb%20c");
    expect(calls[0]?.headers.get("Authorization")).toBe("secret-key");
  });

  test("backendCreateOrUpdate PUTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(BACKEND, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.backendCreateOrUpdate({ backendid: "b1", body: BACKEND });
    expect(result).toEqual(BACKEND);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(BACKEND));
  });

  test("backendUpdate PATCHes with If-Match and resolves on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.backendUpdate({ backendid: "b1", ifMatch: "*", body: { title: "renamed" } })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.body).toBe(JSON.stringify({ title: "renamed" }));
  });

  test("backendDelete resolves for 204 responses", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.backendDelete({ backendid: "b1", ifMatch: "*" })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.backendsList()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.backendsList().catch((err: unknown) => err);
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
    await expect(client.backendsList()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.backendGet({ backendid: "b1" })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection, missing path parameters and bad protocols", async () => {
    const injected = new OrchidClient({
      headers: { "X-Bad": "a\r\nb" },
      fetch: mockFetch(() => json({})).fetch,
      maxRetries: 0,
    });
    await expect(injected.backendsList()).rejects.toThrow("Invalid CRLF sequence in header value");
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.expandPath("/backends/{backendid}", { backendid: "" })).toThrow(
      "Missing path parameter: backendid"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/backends")).toThrow(
      "Unsupported protocol"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.backendsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("backend_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(BACKEND));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "backend_get");
    if (!tool) {
      throw new Error("backend_get tool missing");
    }
    const result = await tool.handler({ backendid: "b1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(BACKEND));
  });

  test("backend_list validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("backend_list", { top: 0 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("backend_list", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("mutation handlers acknowledge success", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("backend_delete", { backendid: "b1", ifMatch: "*" });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("deleted");
    const updated = await server.callTool("backend_update", {
      backendid: "b1",
      ifMatch: "*",
      body: { title: "renamed" },
    });
    expect(updated.content[0]?.text).toBe("updated");
  });

  test("backend_create_or_update returns the created contract", async () => {
    const { fetch } = mockFetch(() => json(BACKEND, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("backend_create_or_update", {
      backendid: "b1",
      body: BACKEND,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(BACKEND));
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
