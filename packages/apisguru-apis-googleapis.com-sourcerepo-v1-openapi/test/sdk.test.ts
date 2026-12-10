import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Repo,
} from "../src/client";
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

const REPO_NAME = "projects/my-project/repos/my-repo";
const REPO: Repo = { name: REPO_NAME, size: "42", url: "https://source.developers.google.com/p/my-project/r/my-repo" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "DELETE /v1/{name}",
      "GET /v1/{name}",
      "PATCH /v1/{name}",
      "GET /v1/{name}/config",
      "PATCH /v1/{name}/config",
      "GET /v1/{name}/repos",
      "POST /v1/{name}:sync",
      "POST /v1/{parent}/repos",
      "GET /v1/{resource}:getIamPolicy",
      "POST /v1/{resource}:setIamPolicy",
      "POST /v1/{resource}:testIamPermissions",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("sourcerepo.projects."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getRepo hits GET /v1/{name} and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(REPO));
    const client = new OrchidClient({ fetch, accessToken: "secret-token" });
    const repo = await client.getRepo(REPO_NAME);
    expect(repo).toEqual(REPO);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`https://sourcerepo.googleapis.com/v1/${REPO_NAME}`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.body).toBeNull();
  });

  test("listRepos forwards pageSize/pageToken and the Google system parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ repos: [REPO], nextPageToken: "next" }));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    const page = await client.listRepos(
      "projects/my-project",
      { pageSize: 25, pageToken: "cursor" },
      { globals: { prettyPrint: true, alt: "json", key: "api-key" } }
    );
    expect(page.repos).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1/projects/my-project/repos");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("cursor");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("key")).toBe("api-key");
  });

  test("patchRepo sends a JSON body to PATCH /v1/{name}", async () => {
    const { fetch, calls } = mockFetch(() => json(REPO));
    const client = new OrchidClient({ fetch });
    await client.patchRepo(REPO_NAME, { repo: { name: REPO_NAME }, updateMask: "name" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ repo: { name: REPO_NAME }, updateMask: "name" });
  });

  test("getIamPolicy encodes options.requestedPolicyVersion", async () => {
    const { fetch, calls } = mockFetch(() => json({ bindings: [], version: 3 }));
    const client = new OrchidClient({ fetch });
    const policy = await client.getIamPolicy(REPO_NAME, { requestedPolicyVersion: 3 });
    expect(policy.version).toBe(3);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1/${REPO_NAME}:getIamPolicy`);
    expect(url.searchParams.get("options.requestedPolicyVersion")).toBe("3");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(REPO)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getRepo(REPO_NAME)).resolves.toEqual(REPO);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getRepo(REPO_NAME).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "permission denied" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.deleteRepo(REPO_NAME)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getRepo(REPO_NAME)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getRepo(REPO_NAME, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("blocks unsafe path parameters and non-HTTP base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/{name}", { name: REPO_NAME })).toThrow("Unsupported protocol");
    const same = new OrchidClient({ baseUrl: "https://example.test" });
    expect(() => same.buildUrl("/v1/{name}", { name: "projects/x/repos/../../evil" })).toThrow(
      "Unsafe path segment"
    );
    expect(() => same.buildUrl("/v1/{name}", {})).toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(REPO));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.getRepo(REPO_NAME)).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(REPO));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "sourcerepo_projects_repos_get");
    if (!tool) {
      throw new Error("get tool missing");
    }
    const result = await tool.handler({ name: REPO_NAME });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(REPO);
    expect(calls[0]?.method).toBe("GET");
  });

  test("create handler validates input and posts the repo body", async () => {
    const { fetch, calls } = mockFetch(() => json(REPO));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("sourcerepo_projects_repos_create", { parent: "" });
    expect(invalid.isError).toBe(true);
    const created = await server.callTool("sourcerepo_projects_repos_create", {
      parent: "projects/my-project",
      repo: { name: REPO_NAME },
    });
    expect(created.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/my-project/repos");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: REPO_NAME });
  });

  test("setIamPolicy handler reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "permission denied" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("sourcerepo_projects_repos_set_iam_policy", {
      resource: REPO_NAME,
      policy: { bindings: [{ role: "roles/viewer", members: ["user:a@example.com"] }], version: 3 },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1/${REPO_NAME}:setIamPolicy`);
  });

  test("testIamPermissions handler forwards permissions and globals", async () => {
    const { fetch, calls } = mockFetch(() => json({ permissions: ["source.repos.get"] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("sourcerepo_projects_repos_test_iam_permissions", {
      resource: REPO_NAME,
      permissions: ["source.repos.get"],
      options: { globals: { quotaUser: "worker-1" } },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ permissions: ["source.repos.get"] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("quotaUser")).toBe("worker-1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ permissions: ["source.repos.get"] });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
