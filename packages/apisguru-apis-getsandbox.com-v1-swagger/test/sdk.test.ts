import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SandboxClient,
  createClient,
  encodePathSegment,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, SearchActivityInput, createGetSandboxTool, findTool } from "../src/mcp.js";

interface RecordedCall {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: unknown;
  readonly rawBody?: string;
  readonly headers?: Record<string, string>;
}

function requestUrl(input: string | URL | Request): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.toString();
  return input.url;
}

function createMockFetch(responses: readonly MockResponse[]): {
  fetch: FetchLike;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: requestUrl(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const current = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    const payload =
      current.rawBody !== undefined
        ? current.rawBody
        : current.body === undefined
          ? ""
          : JSON.stringify(current.body);
    return new Response(payload, {
      status: current.status ?? 200,
      headers: { "Content-Type": "application/json", ...(current.headers ?? {}) },
    });
  };
  return { fetch: fetchImpl, calls };
}

const SANDBOX = {
  id: "s-328f0d3a-7cf8-400c-a5e8-dc0e84b737b3",
  name: "testbox",
  description: "",
  configuredRoutes: [],
  hasRepository: true,
  apiDefinition: "None" as const,
  stackType: "JavaScript" as const,
  runtimeVersion: "VERSION_2" as const,
  proxyStatus: "STARTED" as const,
  transportType: "HTTP" as const,
  properties: {},
  gitUrl: "http://git.getsandbox.com/testbox.git",
  sandboxUrl: "http://testbox.getsandbox.com",
};

const ACTIVITY = [
  {
    createdTimestamp: 1464829513623,
    messageType: "request" as const,
    sandboxId: SANDBOX.id,
    messageObject: {
      request: { method: "GET", path: "/hello", transport: "HTTP" },
      responses: [{ status: 200, transport: "HTTP" }],
    },
  },
];

describe("SDK_ENDPOINTS", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(9);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(9);
    expect(keys).toContain("GET /1/activity/search");
    expect(keys).toContain("GET /1/sandboxes");
    expect(keys).toContain("POST /1/sandboxes");
    expect(keys).toContain("DELETE /1/sandboxes/{sandboxName}");
    expect(keys).toContain("GET /1/sandboxes/{sandboxName}");
    expect(keys).toContain("PUT /1/sandboxes/{sandboxName}");
    expect(keys).toContain("GET /1/sandboxes/{sandboxName}/fork");
    expect(keys).toContain("DELETE /1/sandboxes/{sandboxName}/state");
    expect(keys).toContain("GET /1/sandboxes/{sandboxName}/state");
  });
});

describe("SandboxClient", () => {
  test("getSandboxesActivity serializes query parameters", async () => {
    const mock = createMockFetch([{ body: ACTIVITY }]);
    const client = createClient({ fetch: mock.fetch, headers: { API_Key: "demo" } });

    const activity = await client.getSandboxesActivity({
      fromTimestamp: 1464829513623,
      sourceSandboxes: "testbox,demo",
      keyword: "hello",
      allTypes: true,
      maxResults: 5,
    });

    expect(activity).toEqual(ACTIVITY);
    expect(mock.calls).toHaveLength(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://getsandbox.com");
    expect(url.pathname).toBe("/api/1/activity/search");
    expect(url.searchParams.get("fromTimestamp")).toBe("1464829513623");
    expect(url.searchParams.get("sourceSandboxes")).toBe("testbox,demo");
    expect(url.searchParams.get("keyword")).toBe("hello");
    expect(url.searchParams.get("allTypes")).toBe("true");
    expect(url.searchParams.get("maxResults")).toBe("5");
    expect(mock.calls[0]?.method).toBe("GET");
    expect(mock.calls[0]?.headers.get("API_Key")).toBe("demo");
  });

  test("getSandboxes omits undefined query values and honours a custom base URL", async () => {
    const mock = createMockFetch([{ body: [SANDBOX] }]);
    const client = new SandboxClient({ baseUrl: "https://example.test/root/", fetch: mock.fetch });

    const sandboxes = await client.getSandboxes({});

    expect(sandboxes).toEqual([SANDBOX]);
    expect(mock.calls[0]?.url).toBe("https://example.test/root/1/sandboxes");
  });

  test("createSandbox posts a JSON body", async () => {
    const mock = createMockFetch([{ body: SANDBOX }]);
    const client = createClient({ fetch: mock.fetch });

    const created = await client.createSandbox({ name: "testbox", transportType: "HTTP" });

    expect(created).toEqual(SANDBOX);
    expect(mock.calls[0]?.method).toBe("POST");
    expect(mock.calls[0]?.url).toBe("https://getsandbox.com/api/1/sandboxes");
    expect(mock.calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ name: "testbox", transportType: "HTTP" });
  });

  test("path parameter operations hit the documented URL", async () => {
    const mock = createMockFetch([
      { body: SANDBOX },
      { body: SANDBOX },
      { rawBody: "" },
      { rawBody: "state-blob" },
      { rawBody: "" },
    ]);
    const client = createClient({ fetch: mock.fetch });

    await client.getSandbox({ sandboxName: "testbox" });
    await client.updateSandbox({ sandboxName: "testbox" }, { name: "testbox" });
    const deleted = await client.deleteSandbox({ sandboxName: "testbox" });
    const state = await client.getSandboxState({ sandboxName: "testbox" });
    await client.deleteSandboxState({ sandboxName: "testbox" });

    const urls = mock.calls.map((c) => `${c.method} ${c.url}`);
    expect(urls).toEqual([
      "GET https://getsandbox.com/api/1/sandboxes/testbox",
      "PUT https://getsandbox.com/api/1/sandboxes/testbox",
      "DELETE https://getsandbox.com/api/1/sandboxes/testbox",
      "GET https://getsandbox.com/api/1/sandboxes/testbox/state",
      "DELETE https://getsandbox.com/api/1/sandboxes/testbox/state",
    ]);
    expect(deleted.status).toBe(200);
    expect(state.body).toBe("state-blob");
  });

  test("forkSandbox uses the GET fork operation", async () => {
    const mock = createMockFetch([{ body: SANDBOX }]);
    const client = createClient({ fetch: mock.fetch });

    const forked = await client.forkSandbox({ sandboxName: "testbox" });

    expect(forked.name).toBe("testbox");
    expect(mock.calls[0]?.method).toBe("GET");
    expect(mock.calls[0]?.url).toBe("https://getsandbox.com/api/1/sandboxes/testbox/fork");
  });

  test("rejects path traversal, control characters and empty names", async () => {
    const mock = createMockFetch([{ body: SANDBOX }]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getSandbox({ sandboxName: "../../secrets" })).rejects.toThrow(
      "forbidden characters",
    );
    await expect(client.getSandbox({ sandboxName: "box\r\nX-Injected: 1" })).rejects.toThrow(
      "forbidden characters",
    );
    await expect(client.getSandbox({ sandboxName: "  " })).rejects.toThrow("must not be empty");
    expect(() => encodePathSegment("..")).toThrow("traverse");
    expect(mock.calls).toHaveLength(0);
  });

  test("retries 503 then 429 honouring Retry-After before succeeding", async () => {
    const mock = createMockFetch([
      { status: 503, body: { error: "unavailable" } },
      { status: 429, body: { error: "slow down" }, headers: { "Retry-After": "0" } },
      { body: SANDBOX },
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 3 });

    const sandbox = await client.getSandbox({ sandboxName: "testbox" });

    expect(sandbox.name).toBe("testbox");
    expect(mock.calls).toHaveLength(3);
  });

  test("surfaces non-retryable failures as ApiError", async () => {
    const mock = createMockFetch([{ status: 404, body: { message: "unknown sandbox" } }]);
    const client = createClient({ fetch: mock.fetch, maxRetries: 2 });

    const failure = client.getSandbox({ sandboxName: "missing" });
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await expect(failure).rejects.toMatchObject({ status: 404 });
    expect(mock.calls).toHaveLength(1);
  });

  test("aborts a hanging request after the timeout", async () => {
    const hangingFetch: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({ fetch: hangingFetch, timeoutMs: 5, maxRetries: 0 });

    await expect(client.getSandboxes()).rejects.toThrow("aborted");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const mock = createMockFetch([{ body: SANDBOX }]);
    const client = createClient({ fetch: mock.fetch, headers: { API_Key: "a\r\nb" } });

    await expect(client.getSandbox({ sandboxName: "testbox" })).rejects.toThrow("CRLF");
    expect(mock.calls).toHaveLength(0);
  });
});

describe("MCP tools", () => {
  test("MCP_TOOLS exposes strict schemas and handlers for all endpoints", () => {
    expect(MCP_TOOLS).toHaveLength(9);
    const keys = MCP_TOOLS.map((t) => `${t.method} ${t.path}`);
    expect(new Set(keys).size).toBe(9);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.operationId.length).toBeGreaterThan(0);
    }
  });

  test("search_activity rejects unknown fields and bad types", () => {
    const tool = findTool("search_activity");
    expect(tool?.inputSchema.safeParse({ keyword: "hello", maxResults: 3 }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ keyword: "hello", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ maxResults: -1 }).success).toBe(false);
    expect(SearchActivityInput.safeParse({ fromTimestamp: 1.5 }).success).toBe(false);
  });

  test("get_sandbox handler calls the SDK and returns the sandbox", async () => {
    const mock = createMockFetch([{ body: SANDBOX }]);
    const tool = createGetSandboxTool({ fetch: mock.fetch });

    const result = await tool.handler({ sandboxName: "testbox" });

    expect(result).toEqual(SANDBOX);
    expect(mock.calls[0]?.url).toBe("https://getsandbox.com/api/1/sandboxes/testbox");
  });

  test("findTool locates tools by name and misses unknown names", () => {
    expect(findTool("list_sandboxes")?.method).toBe("GET");
    expect(findTool("fork_sandbox")?.path).toBe("/1/sandboxes/{sandboxName}/fork");
    expect(findTool("nope")).toBeUndefined();
  });
});
