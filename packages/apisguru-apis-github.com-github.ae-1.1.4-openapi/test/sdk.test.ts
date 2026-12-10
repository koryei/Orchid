import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import {
  ApiError,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  callTool,
  createClient,
  createMcpTools,
  findTool,
  pathParamNames,
  type FetchLike,
} from "../src/index";

interface RecordedRequest {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

const SPEC_PATH = path.join(
  import.meta.dir,
  "../../../specs/valid/apisguru-apis-github.com-github.ae-1.1.4-openapi.json",
);

function mockFetch(
  respond: (req: RecordedRequest) => { status?: number; body?: unknown; headers?: Record<string, string> } = () => ({}),
): { fetch: FetchLike; requests: RecordedRequest[] } {
  const requests: RecordedRequest[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const req: RecordedRequest = {
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    requests.push(req);
    const result = respond(req);
    const status = result.status ?? 200;
    const payload = result.body === undefined ? { ok: true } : result.body;
    const isText = typeof payload === "string";
    return new Response(isText ? payload : JSON.stringify(payload), {
      status,
      headers: { "content-type": isText ? "text/plain" : "application/json", ...(result.headers ?? {}) },
    });
  };
  return { fetch: fetchImpl, requests };
}

const clientWith = (fetchImpl: FetchLike) =>
  createClient({ baseUrl: "https://ghe.example.com", token: "test-token", fetch: fetchImpl });

describe("SDK endpoint manifest", () => {
  test("covers every method and path declared in the OpenAPI spec", () => {
    const doc = JSON.parse(fs.readFileSync(SPEC_PATH, "utf8")) as {
      paths: Record<string, Record<string, unknown>>;
    };
    const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
    const expected = new Set<string>();
    for (const [p, ops] of Object.entries(doc.paths)) {
      for (const m of methods) {
        if (ops[m] && typeof ops[m] === "object") expected.add(`${m.toUpperCase()} ${p}`);
      }
    }
    const actual = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(actual.size).toBe(expected.size);
    for (const key of expected) expect(actual.has(key)).toBe(true);
  });

  test("every entry has an operationId and the MCP tools mirror the manifest", () => {
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    expect(new Set(MCP_TOOLS.map((t) => t.name)).size).toBe(MCP_TOOLS.length);
  });

  test("extracts path template parameter names in order", () => {
    expect(pathParamNames("/repos/{owner}/{repo}/issues/{issue_number}")).toEqual([
      "owner",
      "repo",
      "issue_number",
    ]);
    expect(pathParamNames("/meta")).toEqual([]);
  });
});

describe("SDK request behaviour", () => {
  test("GET interpolates path parameters, encodes them and forwards query values", async () => {
    const { fetch, requests } = mockFetch(() => ({ body: [{ number: 1 }] }));
    const client = clientWith(fetch);
    const res = await client.call<unknown[]>("issues/get", {
      params: { owner: "octo cat", repo: "hello", issue_number: 7 },
      query: { page: 2, per_page: 50 },
    });
    expect(res.status).toBe(200);
    expect(res.data).toEqual([{ number: 1 }]);
    expect(requests[0]?.method).toBe("GET");
    expect(requests[0]?.url).toBe(
      "https://ghe.example.com/repos/octo%20cat/hello/issues/7?page=2&per_page=50",
    );
  });

  test("POST serialises the body as JSON and sets auth plus content headers", async () => {
    const { fetch, requests } = mockFetch(() => ({ status: 201, body: { id: 99 } }));
    const client = clientWith(fetch);
    const res = await client.call("issues/create", {
      params: { owner: "octo", repo: "hello" },
      body: { title: "A new issue" },
    });
    expect(res.status).toBe(201);
    expect(requests[0]?.method).toBe("POST");
    expect(requests[0]?.body).toBe(JSON.stringify({ title: "A new issue" }));
    expect(requests[0]?.headers.get("authorization")).toBe("Bearer test-token");
    expect(requests[0]?.headers.get("content-type")).toBe("application/json");
  });

  test("throws a typed ApiError carrying the server message on failure", async () => {
    const { fetch } = mockFetch(() => ({ status: 404, body: { message: "Not Found" } }));
    const client = clientWith(fetch);
    const error = await client
      .call("repos/get", { params: { owner: "octo", repo: "missing" } })
      .then(() => null, (err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect((error as ApiError).message).toBe("Not Found");
  });

  test("propagates an already-aborted external signal to the transport", async () => {
    let seenSignal: AbortSignal | undefined;
    const fetchImpl: FetchLike = async (_input, init) => {
      seenSignal = init?.signal ?? undefined;
      return new Response("{}", { status: 200, headers: { "content-type": "application/json" } });
    };
    const client = clientWith(fetchImpl);
    const controller = new AbortController();
    controller.abort();
    await client.call("users/get-by-username", {
      params: { username: "octocat" },
      signal: controller.signal,
    });
    expect(seenSignal?.aborted).toBe(true);
  });

  test("rejects unknown operation ids", async () => {
    const { fetch } = mockFetch();
    const client = clientWith(fetch);
    const error = await client.call("does/not-exist").then(() => null, (err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("each tool exposes a strict Zod schema and an executable handler", () => {
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ query: { page: 1 } }).success).toBe(true);
    }
  });

  test("callTool validates input and dispatches to the SDK client", async () => {
    const { fetch, requests } = mockFetch(() => ({ body: { login: "octocat" } }));
    const tools = createMcpTools({ baseUrl: "https://ghe.example.com", token: "t", fetch });
    const result = await callTool("users_get_by_username", { params: { username: "octocat" } }, tools);
    expect(result.status).toBe(200);
    expect(result.data).toEqual({ login: "octocat" });
    expect(requests[0]?.url).toBe("https://ghe.example.com/users/octocat");
    expect(findTool("users_get_by_username", tools)?.method).toBe("GET");
  });

  test("callTool surfaces schema violations and unknown tool names", async () => {
    const { fetch } = mockFetch();
    const tools = createMcpTools({ fetch });
    await expect(
      callTool("gists_create", { query: { page: { nested: true } } }, tools),
    ).rejects.toThrow();
    await expect(callTool("nope", {}, tools)).rejects.toThrow("Unknown MCP tool: nope");
  });
});
