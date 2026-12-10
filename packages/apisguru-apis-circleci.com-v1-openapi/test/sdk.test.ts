import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CircleCIClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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

const sampleBuild = {
  build_num: 42,
  status: "success",
  branch: "main",
  reponame: "circleci-docs",
  username: "gh",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /me",
      "GET /project/{username}/{project}",
      "POST /project/{username}/{project}",
      "DELETE /project/{username}/{project}/build-cache",
      "GET /project/{username}/{project}/checkout-key",
      "POST /project/{username}/{project}/checkout-key",
      "DELETE /project/{username}/{project}/checkout-key/{fingerprint}",
      "GET /project/{username}/{project}/checkout-key/{fingerprint}",
      "GET /project/{username}/{project}/envvar",
      "POST /project/{username}/{project}/envvar",
      "DELETE /project/{username}/{project}/envvar/{name}",
      "GET /project/{username}/{project}/envvar/{name}",
      "POST /project/{username}/{project}/ssh-key",
      "POST /project/{username}/{project}/tree/{branch}",
      "GET /project/{username}/{project}/{build_num}",
      "GET /project/{username}/{project}/{build_num}/artifacts",
      "POST /project/{username}/{project}/{build_num}/cancel",
      "POST /project/{username}/{project}/{build_num}/retry",
      "GET /project/{username}/{project}/{build_num}/tests",
      "GET /projects",
      "GET /recent-builds",
      "POST /user/heroku-key",
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.path.startsWith("/"))).toBe(true);
  });
});

describe("CircleCIClient", () => {
  test("getMe hits /me and sends the circle-token query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ login: "octocat", name: "Octo Cat" }));
    const client = new CircleCIClient({ fetch, token: "secret-token" });
    const me = await client.getMe();
    expect(me.login).toBe("octocat");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://circleci.com");
    expect(url.pathname).toBe("/api/v1/me");
    expect(url.searchParams.get("circle-token")).toBe("secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getProjectBuilds forwards limit, offset and filter query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([sampleBuild]));
    const client = createClient({ fetch });
    const builds = await client.getProjectBuilds("gh", "circleci-docs", {
      limit: 10,
      offset: 5,
      filter: "failed",
    });
    expect(builds).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/project/gh/circleci-docs");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("offset")).toBe("5");
    expect(url.searchParams.get("filter")).toBe("failed");
  });

  test("triggerBuild posts a JSON body to the project endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ build_num: 7, status: "queued" }, 201));
    const client = new CircleCIClient({ fetch });
    const summary = await client.triggerBuild("gh", "circleci-docs", {
      revision: "abc123",
      build_parameters: { FOO: "bar" },
    });
    expect(summary.build_num).toBe(7);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      revision: "abc123",
      build_parameters: { FOO: "bar" },
    });
  });

  test("checkout key, envvar and cache helpers hit their documented paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/envvar")) return json([{ name: "A", value: "1" }]);
      if (url.pathname.endsWith("/checkout-key")) return json([{ fingerprint: "ab:cd" }]);
      return json({ status: "ok", message: "OK" });
    });
    const client = new CircleCIClient({ fetch });
    expect(await client.clearBuildCache("gh", "circleci-docs")).toEqual({ status: "ok", message: "OK" });
    expect(await client.listCheckoutKeys("gh", "circleci-docs")).toHaveLength(1);
    expect(await client.listEnvVars("gh", "circleci-docs")).toHaveLength(1);
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "DELETE /api/v1/project/gh/circleci-docs/build-cache",
      "GET /api/v1/project/gh/circleci-docs/checkout-key",
      "GET /api/v1/project/gh/circleci-docs/envvar",
    ]);
  });

  test("build-level helpers encode the build number segment", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/tests")) return json({ tests: [{ name: "a", result: "success" }] });
      if (url.pathname.endsWith("/artifacts")) {
        return json([{ path: "out.txt", url: "https://example.test/out.txt", node_index: 0 }]);
      }
      return json(sampleBuild);
    });
    const client = new CircleCIClient({ fetch });
    expect((await client.getBuild("gh", "circleci-docs", 42)).build_num).toBe(42);
    expect(await client.getBuildArtifacts("gh", "circleci-docs", 42)).toEqual([
      { path: "out.txt", url: "https://example.test/out.txt", node_index: 0 },
    ]);
    expect((await client.cancelBuild("gh", "circleci-docs", 42)).status).toBe("success");
    expect((await client.retryBuild("gh", "circleci-docs", 42)).branch).toBe("main");
    expect((await client.getBuildTests("gh", "circleci-docs", 42)).tests?.[0]?.name).toBe("a");
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/api/v1/project/gh/circleci-docs/42",
      "/api/v1/project/gh/circleci-docs/42/artifacts",
      "/api/v1/project/gh/circleci-docs/42/cancel",
      "/api/v1/project/gh/circleci-docs/42/retry",
      "/api/v1/project/gh/circleci-docs/42/tests",
    ]);
  });

  test("listProjects and getRecentBuilds call the collection endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/projects") ? json([{ reponame: "docs" }]) : json([sampleBuild])
    );
    const client = new CircleCIClient({ fetch });
    expect(await client.listProjects()).toHaveLength(1);
    expect(await client.getRecentBuilds({ limit: 3 })).toHaveLength(1);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/api/v1/projects",
      "/api/v1/recent-builds",
    ]);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("limit")).toBe("3");
  });

  test("createEnvVar, getEnvVar and deleteEnvVar use the name segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "STRIPE", value: "abc" }));
    const client = new CircleCIClient({ fetch });
    expect((await client.createEnvVar("gh", "docs", "STRIPE", "abc")).name).toBe("STRIPE");
    expect((await client.getEnvVar("gh", "docs", "STRIPE")).value).toBe("abc");
    expect(await client.deleteEnvVar("gh", "docs", "STRIPE")).toEqual({ name: "STRIPE", value: "abc" });
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "POST /api/v1/project/gh/docs/envvar",
      "GET /api/v1/project/gh/docs/envvar/STRIPE",
      "DELETE /api/v1/project/gh/docs/envvar/STRIPE",
    ]);
  });

  test("branch builds keep slashes but reject traversal", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleBuild, 201));
    const client = new CircleCIClient({ fetch });
    await client.triggerBuildByBranch("gh", "docs", "feature/login");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/project/gh/docs/tree/feature/login");
    await expect(client.triggerBuildByBranch("gh", "docs", "../../admin")).rejects.toThrow(
      "Unsafe path parameter"
    );
  });

  test("addHerokuKey posts an urlencoded apikey form body", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "OK" }));
    const client = new CircleCIClient({ fetch });
    expect(await client.addHerokuKey("heroku-key")).toEqual({ message: "OK" });
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(calls[0]?.body).toBe("apikey=heroku-key");
  });

  test("createSshKey sends the hostname and private key payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "a private key is required" }));
    const client = new CircleCIClient({ fetch });
    await client.createSshKey("gh", "docs", { hostname: "example.com", private_key: "-----BEGIN-----" });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      hostname: "example.com",
      private_key: "-----BEGIN-----",
    });
  });

  test("rejects path traversal, missing params, unsupported protocols and foreign origins", async () => {
    const client = new CircleCIClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getProjectBuilds("../secret", "docs")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getProjectBuilds("gh", "a/b")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/project/{username}", {})).toThrow("Missing required path parameter");
    expect(() => new CircleCIClient({ baseUrl: "ftp://example.test" }).buildUrl("/me")).toThrow(
      "Unsupported protocol"
    );
    const custom = new CircleCIClient({ baseUrl: "https://example.test/api/v1/" });
    expect(custom.buildUrl("/projects").toString()).toBe("https://example.test/api/v1/projects");
  });

  test("retries 429 honouring Retry-After, then 503 exhaustion surfaces ApiError", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([sampleBuild])
    );
    const client = new CircleCIClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getRecentBuilds()).resolves.toHaveLength(1);
    expect(calls).toHaveLength(2);

    const failing = mockFetch(() => json({ message: "down" }, 503));
    const broken = new CircleCIClient({ fetch: failing.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await broken.getMe().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(failing.calls).toHaveLength(2);
  });

  test("does not retry 4xx, rejects malformed JSON and blocks CRLF header injection", async () => {
    const notFound = mockFetch(() => json({ message: "missing" }, 404));
    await expect(new CircleCIClient({ fetch: notFound.fetch, maxRetries: 3 }).getMe()).rejects.toThrow(
      "HTTP 404"
    );
    expect(notFound.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    await expect(new CircleCIClient({ fetch: malformed.fetch, maxRetries: 0 }).getMe()).rejects.toThrow(
      "Malformed JSON response"
    );

    const injected = new CircleCIClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(injected.getMe()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("forwards the caller abort signal to the request", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new CircleCIClient({ fetch: fetchImpl, headers: { "X-Trace": "abc" }, maxRetries: 0 });
    await expect(client.getMe({ signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_me handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ login: "octocat" }));
    const tools = createMcpTools(new CircleCIClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_me");
    if (!tool) {
      throw new Error("get_me tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"login\":\"octocat\"}");
  });

  test("get_build validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new CircleCIClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_build", { username: "gh", project: "docs" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const injected = await server.callTool("get_build", {
      username: "gh",
      project: "../secret",
      build_num: 1,
    });
    expect(injected.isError).toBe(true);
    const failure = await server.callTool("get_build", {
      username: "gh",
      project: "docs",
      build_num: 1,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("trigger_build handler posts the build parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ build_num: 9, status: "queued" }, 201));
    const server = createMcpServer(new CircleCIClient({ fetch }));
    const result = await server.callTool("trigger_build", {
      username: "gh",
      project: "docs",
      revision: "deadbeef",
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ revision: "deadbeef" });
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ build_num: 9, status: "queued" });
  });

  test("trigger_build_branch rejects traversal and reaches the branch endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleBuild, 201));
    const server = createMcpServer(new CircleCIClient({ fetch }));
    const rejected = await server.callTool("trigger_build_branch", {
      username: "gh",
      project: "docs",
      branch: "../../admin",
    });
    expect(rejected.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const accepted = await server.callTool("trigger_build_branch", {
      username: "gh",
      project: "docs",
      branch: "feature/login",
    });
    expect(accepted.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/project/gh/docs/tree/feature/login");
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new CircleCIClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-circleci.com-v1-openapi");
    expect(server.version).toBe("v1");
  });
});
