import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CloudShellClient,
  SDK_ENDPOINTS,
  createClient,
  toQueryParams,
  type Environment,
  type FetchLike,
} from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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

const ENV = "users/me/environments/default";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "POST /v1/{environment}:addPublicKey",
      "POST /v1/{environment}:removePublicKey",
      "DELETE /v1/{name}",
      "GET /v1/{name}",
      "POST /v1/{name}:authorize",
      "POST /v1/{name}:cancel",
      "POST /v1/{name}:start",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("cloudshell."))).toBe(true);
  });
});

describe("CloudShellClient", () => {
  test("getEnvironment issues GET on the resource name and decodes the payload", async () => {
    const environment: Environment = { name: ENV, id: "default", state: "RUNNING", sshPort: 22 };
    const { fetch, calls } = mockFetch(() => json(environment));
    const client = new CloudShellClient({ fetch });
    const result = await client.getEnvironment(ENV);
    expect(result).toEqual(environment);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`https://cloudshell.googleapis.com/v1/${ENV}`);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getEnvironment forwards list query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await client.getEnvironment(ENV, { filter: "state=RUNNING", pageSize: 5, pageToken: "tok" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("filter")).toBe("state=RUNNING");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("tok");
  });

  test("addPublicKey posts a JSON body and maps Google query parameters", async () => {
    const operation = { name: "operations/abc", done: false };
    const { fetch, calls } = mockFetch(() => json(operation));
    const client = new CloudShellClient({ fetch });
    const result = await client.addPublicKey(ENV, { key: "ssh-rsa AAAA" }, { key: "api-key", prettyPrint: true });
    expect(result).toEqual(operation);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ key: "ssh-rsa AAAA" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1/${ENV}:addPublicKey`);
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
  });

  test("removePublicKey targets the removePublicKey verb", async () => {
    const { fetch, calls } = mockFetch(() => json({ done: true }));
    const client = new CloudShellClient({ fetch });
    await client.removePublicKey(ENV, { key: "ssh-rsa AAAA" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1/${ENV}:removePublicKey`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ key: "ssh-rsa AAAA" });
  });

  test("deleteOperation issues DELETE without a body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CloudShellClient({ fetch });
    await client.deleteOperation("operations/abc");
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://cloudshell.googleapis.com/v1/operations/abc");
    expect(calls[0]?.body).toBeNull();
  });

  test("authorizeEnvironment, cancelOperation and startEnvironment post bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/xyz", done: true }));
    const client = new CloudShellClient({ fetch });
    await client.authorizeEnvironment(ENV, { accessToken: "at", expireTime: "2030-01-01T00:00:00Z", idToken: "it" });
    await client.cancelOperation("operations/xyz");
    await client.startEnvironment(ENV, { publicKeys: ["ssh-rsa AAAA"] });
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([`/v1/${ENV}:authorize`, "/v1/operations/xyz:cancel", `/v1/${ENV}:start`]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      accessToken: "at",
      expireTime: "2030-01-01T00:00:00Z",
      idToken: "it",
    });
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({});
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ publicKeys: ["ssh-rsa AAAA"] });
  });

  test("toQueryParams maps every Google parameter onto its wire name", () => {
    const query = toQueryParams({
      xgafv: "2",
      accessToken: "a",
      alt: "json",
      callback: "cb",
      fields: "name",
      key: "k",
      oauthToken: "o",
      prettyPrint: false,
      quotaUser: "q",
      uploadProtocol: "raw",
      uploadType: "media",
    });
    expect(query).toEqual({
      "$.xgafv": "2",
      access_token: "a",
      alt: "json",
      callback: "cb",
      fields: "name",
      key: "k",
      oauth_token: "o",
      prettyPrint: false,
      quotaUser: "q",
      upload_protocol: "raw",
      uploadType: "media",
    });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ name: ENV })
    );
    const client = new CloudShellClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getEnvironment(ENV)).resolves.toEqual({ name: ENV });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new CloudShellClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getEnvironment(ENV).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "denied" }, 403));
    const client = new CloudShellClient({ fetch, maxRetries: 3 });
    await expect(client.getEnvironment(ENV)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new CloudShellClient({ fetch, maxRetries: 0 });
    await expect(client.getEnvironment(ENV)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new CloudShellClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getEnvironment(ENV, {}, {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and path traversal", () => {
    const client = new CloudShellClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/{name}", { name: ENV })).toThrow("Unsupported protocol");
    const safe = new CloudShellClient();
    expect(() => safe.buildUrl("/v1/{name}", { name: "../../secrets" })).toThrow("Path traversal blocked");
    expect(() => safe.buildUrl("/v1/{name}", {})).toThrow("Missing path parameter");
    expect(() => safe.buildUrl("/v1/{name}", { name: "" })).toThrow("Empty path parameter");
  });

  test("percent-encodes path parameters while preserving resource separators", () => {
    const client = new CloudShellClient();
    const url = client.buildUrl("/v1/{name}", { name: "users/a b@example.com/environments/default" });
    expect(url.pathname).toBe("/v1/users/a%20b%40example.com/environments/default");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(MCP_SERVER.listTools()).toHaveLength(MCP_TOOLS.length);
  });

  test("get_environment handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ name: ENV, state: "RUNNING" }));
    const tools = createMcpTools(new CloudShellClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_environment");
    if (!tool) {
      throw new Error("get_environment tool missing");
    }
    const result = await tool.handler({ name: ENV });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ name: ENV, state: "RUNNING" });
  });

  test("start_environment handler forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1", done: false }));
    const server = createMcpServer(new CloudShellClient({ fetch }));
    const result = await server.callTool("start_environment", { name: ENV, publicKeys: ["ssh-rsa AAAA"] });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1/${ENV}:start`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ publicKeys: ["ssh-rsa AAAA"] });
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 403));
    const server = createMcpServer(new CloudShellClient({ fetch }));
    const invalid = await server.callTool("add_public_key", { environment: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("add_public_key", { environment: ENV, key: "ssh-rsa AAAA" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new CloudShellClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});
