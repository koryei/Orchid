import { describe, expect, it } from "bun:test";
import {
  ApiError,
  FirebaseAppDistributionClient,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  callTool,
  createClient,
  createMcpServer,
} from "../src/index";

interface Recorded {
  method: string;
  url: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (req: Recorded, call: number) => Response | Promise<Response>;

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
    ...init,
  });
}

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const req: Recorded = {
      method: init?.method ?? "GET",
      url: String(input),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(req);
    return responder(req, calls.length);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
  new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => {
      reject(new DOMException("Aborted", "AbortError"));
    });
  })) as typeof globalThis.fetch;

const groupPage = {
  groups: [{ displayName: "QA", name: "projects/42/groups/qa-team", testerCount: 3 }],
  nextPageToken: "page-2",
};

describe("SDK_ENDPOINTS parity", () => {
  it("declares every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual([
      "POST /v1/{app}/releases:upload",
      "POST /v1/{group}:batchJoin",
      "POST /v1/{group}:batchLeave",
      "DELETE /v1/{name}",
      "GET /v1/{name}",
      "PATCH /v1/{name}",
      "GET /v1/{name}/operations",
      "POST /v1/{name}:cancel",
      "POST /v1/{name}:distribute",
      "POST /v1/{name}:wait",
      "GET /v1/{parent}/feedbackReports",
      "GET /v1/{parent}/groups",
      "POST /v1/{parent}/groups",
      "GET /v1/{parent}/releases",
      "POST /v1/{parent}/releases:batchDelete",
      "GET /v1/{parent}/testers",
      "POST /v1/{project}/testers:batchAdd",
      "POST /v1/{project}/testers:batchRemove",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("FirebaseAppDistributionClient", () => {
  it("lists groups with query parameters and an auth header", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(groupPage));
    const client = createClient({ baseUrl: "https://fad.example.test", token: "ya29.token", fetch });

    const page = await client.listGroups("projects/42", {
      query: { pageSize: 10, pageToken: "tok", alt: "json" },
    });

    expect(page.nextPageToken).toBe("page-2");
    expect(page.groups?.[0]?.displayName).toBe("QA");
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url).toBe("https://fad.example.test/v1/projects/42/groups?pageSize=10&pageToken=tok&alt=json");
    expect(call?.headers.get("Authorization")).toBe("Bearer ya29.token");
    expect(call?.body).toBeUndefined();
  });

  it("posts a JSON body to the batch tester endpoint", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ testers: [{ name: "projects/42/testers/a@b.co" }] }));
    const client = createClient({ baseUrl: "https://fad.example.test", fetch });

    const res = await client.batchAddTesters("projects/42", { emails: ["a@b.co", "c@d.co"] });

    expect(res.testers).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://fad.example.test/v1/projects/42/testers:batchAdd");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ emails: ["a@b.co", "c@d.co"] });
  });

  it("routes the two /v1/{name} operations by method", async () => {
    const { fetch, calls } = mockFetch((req) =>
      req.method === "DELETE" ? jsonResponse({}) : jsonResponse({ name: "projects/42/groups/qa" }),
    );
    const client = createClient({ baseUrl: "https://fad.example.test", fetch });

    const group = await client.getGroup("projects/42/groups/qa");
    const empty = await client.deleteGroup("projects/42/groups/qa");

    expect(group.name).toBe("projects/42/groups/qa");
    expect(empty).toEqual({});
    expect(calls.map((c) => c.method)).toEqual(["GET", "DELETE"]);
    expect(calls[0]?.url).toBe("https://fad.example.test/v1/projects/42/groups/qa");
  });

  it("uploads a binary with an octet-stream body", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ name: "operations/upload-1", done: false }));
    const client = createClient({ baseUrl: "https://fad.example.test", fetch });

    const op = await client.uploadRelease("projects/42/apps/app-1", "binary-payload");

    expect(op.name).toBe("operations/upload-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://fad.example.test/v1/projects/42/apps/app-1/releases:upload");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/octet-stream");
    expect(calls[0]?.body).toBe("binary-payload");
  });

  it("retries 503 then succeeds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1
        ? new Response(JSON.stringify({ error: { message: "backend unavailable" } }), { status: 503 })
        : jsonResponse({ operations: [], nextPageToken: "" }),
    );
    const client = createClient({ baseUrl: "https://fad.example.test", fetch, baseDelayMs: 1 });

    const res = await client.listOperations("projects/42/apps/app-1/releases/r-1");

    expect(res.operations).toEqual([]);
    expect(calls).toHaveLength(2);
    expect(calls[0]?.url).toBe("https://fad.example.test/v1/projects/42/apps/app-1/releases/r-1/operations");
  });

  it("honours Retry-After on 429 and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1
        ? new Response("{}", { status: 429, headers: { "Retry-After": "0" } })
        : jsonResponse({ releases: [{ name: "projects/42/apps/app-1/releases/r-1" }] }),
    );
    const client = createClient({ baseUrl: "https://fad.example.test", fetch, baseDelayMs: 1 });

    const res = await client.listReleases("projects/42/apps/app-1", { query: { pageSize: 1 } });

    expect(res.releases?.[0]?.name).toBe("projects/42/apps/app-1/releases/r-1");
    expect(calls).toHaveLength(2);
  });

  it("surfaces the Google error message for non-retryable failures", async () => {
    const { fetch, calls } = mockFetch(() =>
      new Response(JSON.stringify({ error: { code: 403, message: "caller lacks permission" } }), { status: 403 }),
    );
    const client = createClient({ baseUrl: "https://fad.example.test", fetch, baseDelayMs: 1 });

    const error = await client
      .distributeRelease("projects/42/apps/a/releases/r", { testerEmails: ["a@b.co"] })
      .catch((err: unknown) => err);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(403);
    expect((error as ApiError).message).toBe("caller lacks permission");
    expect(calls).toHaveLength(1);
  });

  it("aborts a request that exceeds the timeout", async () => {
    const client = createClient({
      baseUrl: "https://fad.example.test",
      fetch: hangingFetch,
      timeoutMs: 5,
      maxRetries: 0,
    });

    const error = await client.getGroup("projects/42/groups/qa").catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).name).toBe("AbortError");
  });

  it("rejects unsafe base URLs (SSRF guard)", async () => {
    const client = createClient({ baseUrl: "ftp://fad.example.test" });

    const error = await client.getGroup("projects/42/groups/qa").catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("Unsupported protocol");
  });

  it("rejects traversal segments in path parameters", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = new FirebaseAppDistributionClient({ baseUrl: "https://fad.example.test", fetch });

    const error = await client.getGroup("projects/42/../secrets").catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });

  it("rejects CRLF sequences in header values", async () => {
    const { fetch } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: "https://fad.example.test", fetch });

    const error = await client
      .getGroup("projects/42/groups/qa", { headers: { "X-Test": "ok\r\nInjected: 1" } })
      .catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("CRLF");
  });
});

describe("MCP_TOOLS", () => {
  it("covers every endpoint with a strict schema and handler", () => {
    const mcpKeys = MCP_TOOLS.map((t) => `${t.method} ${t.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
  });

  it("invokes the SDK through a tool handler", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(groupPage));
    const client = createClient({ baseUrl: "https://fad.example.test", fetch });
    const server = createMcpServer(client);

    const result = await server.callTool("list_groups", { parent: "projects/42", pageSize: 5 });

    expect(result).toEqual(groupPage);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://fad.example.test/v1/projects/42/groups?pageSize=5");
  });

  it("sends the parsed body of a batch tool", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ emails: ["a@b.co"] }));
    const client = createClient({ baseUrl: "https://fad.example.test", fetch });

    const result = await callTool(client, "batch_remove_testers", {
      project: "projects/42",
      emails: ["a@b.co"],
    });

    expect(result).toEqual({ emails: ["a@b.co"] });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://fad.example.test/v1/projects/42/testers:batchRemove");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ emails: ["a@b.co"] });
  });

  it("rejects invalid arguments before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: "https://fad.example.test", fetch });

    const error = await callTool(client, "list_releases", { parent: "projects/42", pageSize: 5000 }).catch(
      (err: unknown) => err,
    );

    expect(error).toBeInstanceOf(Error);
    expect(calls).toHaveLength(0);
  });

  it("rejects unknown tool names", async () => {
    const client = createClient({ baseUrl: "https://fad.example.test" });
    const error = await callTool(client, "nope", {}).catch((err: unknown) => err);
    expect((error as Error).message).toBe("Unknown MCP tool: nope");
  });
});
