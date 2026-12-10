import { describe, expect, test } from "bun:test";
import {
  CodeCatalystApiError,
  CodeCatalystClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
  resolveSameOrigin,
  toQueryString,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://codecatalyst.global.api.aws";
const SPACE = "my-space";
const PROJECT = "my-project";
const ENV_ID = "11111111-2222-3333-4444-555555555555";

describe("CodeCatalystClient", () => {
  test("defaults to the documented global base URL and serialises query params", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/session")).toBe(`${BASE}/session`);
    expect(toQueryString({ a: "1", b: undefined, c: "", d: 2 })).toBe("a=1&d=2");
  });

  test("createAccessToken PUTs JSON and returns the parsed token", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ secret: "s3cr3t", name: "ci", accessTokenId: "tok-1" }, 201)
    );
    const client = new CodeCatalystClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.createAccessToken({ name: "ci" });

    expect(res.accessTokenId).toBe("tok-1");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/v1/accessTokens`);
    expect(call.method).toBe("PUT");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect((JSON.parse(call.body ?? "{}") as JsonObject).name).toBe("ci");
  });

  test("getUserDetails keeps optional params in the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ userId: "u-1", userName: "ada" }));
    const client = new CodeCatalystClient({ fetch });

    const res = await client.getUserDetails({ userName: "ada" });

    expect(res.userName).toBe("ada");
    expect(callAt(calls, 0).url).toBe(`${BASE}/userDetails?userName=ada`);
  });

  test("getDevEnvironment encodes path parameters and uses GET", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ id: ENV_ID, status: "RUNNING", spaceName: SPACE })
    );
    const client = new CodeCatalystClient({ fetch });

    const res = await client.getDevEnvironment(SPACE, PROJECT, ENV_ID);

    expect(res.status).toBe("RUNNING");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(
      `${BASE}/v1/spaces/${SPACE}/projects/${PROJECT}/devEnvironments/${ENV_ID}`
    );
  });

  test("createProject PUTs the body to the space-scoped path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: PROJECT, displayName: "Proj" }, 201));
    const client = new CodeCatalystClient({ fetch });

    const res = await client.createProject(SPACE, { displayName: "Proj" });

    expect(res.displayName).toBe("Proj");
    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(call.url).toBe(`${BASE}/v1/spaces/${SPACE}/projects`);
    expect((JSON.parse(call.body ?? "{}") as JsonObject).displayName).toBe("Proj");
  });

  test("listEventLogs POSTs required time range and pagination", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [], nextToken: "n1" }));
    const client = new CodeCatalystClient({ fetch });

    const res = await client.listEventLogs(SPACE, {
      startTime: "2024-01-01T00:00:00Z",
      endTime: "2024-01-02T00:00:00Z",
      maxResults: 10,
    });

    expect(res.nextToken).toBe("n1");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/v1/spaces/${SPACE}/eventLogs`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.startTime).toBe("2024-01-01T00:00:00Z");
    expect(sent.maxResults).toBe(10);
  });

  test("deleteSourceRepository sends DELETE without a body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "repo" }));
    const client = new CodeCatalystClient({ fetch });

    const res = await client.deleteSourceRepository(SPACE, PROJECT, "repo");

    expect(res.name).toBe("repo");
    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.body).toBeUndefined();
    expect(call.url).toBe(
      `${BASE}/v1/spaces/${SPACE}/projects/${PROJECT}/sourceRepositories/repo`
    );
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ identity: "user-1" });
    });
    const client = new CodeCatalystClient({ fetch, maxRetries: 2 });

    const res = await client.verifySession();

    expect(res.identity).toBe("user-1");
    expect(calls).toHaveLength(2);
  });

  test("throws CodeCatalystApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "denied", __type: "AccessDeniedException" }, 403)
    );
    const client = new CodeCatalystClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteSpace(SPACE);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(CodeCatalystApiError);
    const apiError = caught as CodeCatalystApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new CodeCatalystClient({ fetch, maxRetries: 1 });

    await expect(client.getSpace(SPACE)).rejects.toBeInstanceOf(CodeCatalystApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new CodeCatalystClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getSubscription(SPACE)).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/session")).toBe(`${BASE}/session`);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(decodeURIComponent(url.pathname)).toBe(endpoint.path);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 33 unique operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(33);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(33);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("listTools exposes name, description and input schema", () => {
    const listed = listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    expect(findTool("GetSpace")?.inputSchema.safeParse({ name: "a" }).success).toBe(false);
    expect(findTool("GetSpace")?.inputSchema.safeParse({ name: SPACE }).success).toBe(true);
    expect(
      findTool("GetDevEnvironment")?.inputSchema.safeParse({
        spaceName: SPACE,
        projectName: PROJECT,
        id: "not-a-uuid",
      }).success
    ).toBe(false);
    expect(findTool("ListEventLogs")?.inputSchema.safeParse({ spaceName: SPACE }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ https: "https://git.example.com/repo" }));
    const client = new CodeCatalystClient({ fetch });

    const res = await callTool(
      "GetSourceRepositoryCloneUrls",
      { spaceName: SPACE, projectName: PROJECT, sourceRepositoryName: "repo" },
      client
    );

    expect((res as { https?: string }).https).toBe("https://git.example.com/repo");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(
      `${BASE}/v1/spaces/${SPACE}/projects/${PROJECT}/sourceRepositories/repo/cloneUrls`
    );
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CodeCatalystClient({ fetch });

    await expect(callTool("GetSpace", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
