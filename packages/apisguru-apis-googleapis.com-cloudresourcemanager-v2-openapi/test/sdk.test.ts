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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "GET /v1/{name}",
      "GET /v2/folders",
      "POST /v2/folders",
      "POST /v2/folders:search",
      "DELETE /v2/{name}",
      "GET /v2/{name}",
      "PATCH /v2/{name}",
      "POST /v2/{name}:move",
      "POST /v2/{name}:undelete",
      "POST /v2/{resource}:getIamPolicy",
      "POST /v2/{resource}:setIamPolicy",
      "POST /v2/{resource}:testIamPermissions",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("foldersList encodes parent paging params on GET /v2/folders", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ folders: [{ name: "folders/1", displayName: "One" }], nextPageToken: "next" })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.foldersList({ parent: "organizations/99", pageSize: 5, showDeleted: true });
    expect(result.nextPageToken).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://cloudresourcemanager.googleapis.com");
    expect(url.pathname).toBe("/v2/folders");
    expect(url.searchParams.get("parent")).toBe("organizations/99");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("showDeleted")).toBe("true");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("foldersGet interpolates and encodes the path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "folders/12 34", displayName: "Enc" }));
    const client = createClient({ fetch });
    const folder = await client.foldersGet("folders/12 34");
    expect(folder.name).toBe("folders/12 34");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/folders/12%2034");
  });

  test("foldersCreate sends the JSON body and parent query", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/create-1", done: false }));
    const client = new OrchidClient({ fetch });
    const op = await client.foldersCreate({
      parent: "organizations/7",
      body: { displayName: "New", parent: "organizations/7" },
    });
    expect(op.name).toBe("operations/create-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      displayName: "New",
      parent: "organizations/7",
    });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("parent")).toBe("organizations/7");
  });

  test("bearer token is attached and the token provider runs once", async () => {
    const { fetch, calls } = mockFetch(() => json({ permissions: ["a", "b"] }));
    let issued = 0;
    const client = new OrchidClient({
      fetch,
      tokenProvider: async () => {
        issued += 1;
        return "token-abc";
      },
    });
    await client.foldersTestIamPermissions("folders/1", { permissions: ["a", "b"] });
    await client.foldersGet("folders/1");
    expect(issued).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("concurrent calls share a single in-flight token refresh", async () => {
    const { fetch } = mockFetch(() => json({}));
    let issued = 0;
    const client = new OrchidClient({
      fetch,
      tokenProvider: async () => {
        issued += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${issued}`;
      },
    });
    await Promise.all([client.foldersGet("folders/1"), client.foldersGet("folders/2")]);
    expect(issued).toBe(1);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "rate limited" }, 429, { "Retry-After": "0" }) : json({ name: "folders/1" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.foldersGet("folders/1")).resolves.toEqual({ name: "folders/1" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 503 } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.foldersList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503 } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.foldersDelete("folders/1")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsGet("operations/1")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.foldersGet("folders/1", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v2/folders")).toThrow("Unsupported protocol");
    expect(() => client.buildUrl("/v2/{name}")).toThrow("Missing path parameter: name");
  });

  test("empty response bodies resolve to undefined", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.foldersDelete("folders/1")).resolves.toBeUndefined();
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("folders_list handler executes the SDK call and serialises the result", async () => {
    const calls: string[] = [];
    const fetchImpl: FetchLike = async (input) => {
      calls.push(String(input));
      return json({ folders: [{ name: "folders/1" }] });
    };
    const tools = createMcpTools(new OrchidClient({ fetch: fetchImpl }));
    const tool = tools.find((entry) => entry.name === "folders_list");
    if (!tool) {
      throw new Error("folders_list tool missing");
    }
    const result = await tool.handler({ parent: "organizations/1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"folders":[{"name":"folders/1"}]}');
    expect(new URL(calls[0] ?? "").searchParams.get("parent")).toBe("organizations/1");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("folders_get", { name: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("folders_get", { name: "folders/1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("folders_set_iam_policy forwards the policy body", async () => {
    const { fetch, calls } = mockFetch(() => json({ version: 3, etag: "abc" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("folders_set_iam_policy", {
      resource: "folders/5",
      policy: { version: 3, bindings: [{ role: "roles/viewer", members: ["user:a@example.com"] }] },
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/folders/5:setIamPolicy");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      policy: { version: 3, bindings: [{ role: "roles/viewer", members: ["user:a@example.com"] }] },
    });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
