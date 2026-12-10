import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Captured {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

interface MockResponse {
  status?: number;
  body?: string;
  headers?: Record<string, string>;
}

function mockFetch(responder: (captured: Captured) => MockResponse): {
  fetch: (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
  calls: Captured[];
} {
  const calls: Captured[] = [];
  const fetch = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const captured: Captured = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(captured);
    const result = responder(captured);
    return new Response(result.body ?? "", {
      status: result.status ?? 200,
      headers: result.headers ?? { "Content-Type": "application/json" },
    });
  };
  return { fetch, calls };
}

const BASE = "https://registry.example.com";

function makeClient(responder: (captured: Captured) => MockResponse): {
  client: OrchidClient;
  calls: Captured[];
} {
  const mocked = mockFetch(responder);
  const client = new OrchidClient({ baseUrl: BASE, fetch: mocked.fetch, maxRetries: 0 });
  return { client, calls: mocked.calls };
}

describe("SDK endpoints manifest", () => {
  test("exposes the full Registry operation set with unique method/path pairs", () => {
    expect(SDK_ENDPOINTS.length).toBe(35);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
    expect(keys).toContain("GET /v1/projects/{project}/locations/{location}/apis");
    expect(keys).toContain(
      "POST /v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs/{spec}:rollback"
    );
    expect(keys).toContain("GET /v1/projects/{project}/locations/{location}/artifacts/{artifact}:getContents");
  });
});

describe("OrchidClient HTTP behaviour", () => {
  test("GET listApis parses the JSON body and forwards paging params", async () => {
    const { client, calls } = makeClient(() => ({
      body: JSON.stringify({ apis: [{ name: "projects/p/locations/l/apis/a" }], nextPageToken: "n1" }),
    }));
    const page = await client.listApis({ project: "p", location: "l" }, { pageSize: 10, filter: "x=y" });
    expect(page.apis?.[0]?.name).toBe("projects/p/locations/l/apis/a");
    expect(page.nextPageToken).toBe("n1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/p/locations/l/apis");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("filter")).toBe("x=y");
    expect(calls[0]?.method).toBe("GET");
  });

  test("path parameters are encoded and request bodies serialized", async () => {
    const { client, calls } = makeClient(() => ({ body: JSON.stringify({ name: "spec-1" }) }));
    await client.createApiSpec(
      { project: "my project", location: "global", api: "a/1", version: "v1" },
      { filename: "openapi.yaml" },
      { apiSpecId: "spec-1" }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/my%20project/locations/global/apis/a%2F1/versions/v1/specs");
    expect(url.searchParams.get("apiSpecId")).toBe("spec-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ filename: "openapi.yaml" }));
  });

  test("custom colon actions keep the suffix in the path", async () => {
    const { client, calls } = makeClient(() => ({ body: JSON.stringify({ name: "d1" }) }));
    await client.getArtifactContents({ project: "p", location: "l", artifact: "a" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/p/locations/l/artifacts/a:getContents");
  });

  test("constructor token and api key become request headers", async () => {
    const mocked = mockFetch(() => ({ body: "{}" }));
    const client = new OrchidClient({
      baseUrl: BASE,
      fetch: mocked.fetch,
      token: "secret-token",
      apiKey: "key-123",
    });
    await client.getApi({ project: "p", location: "l", api: "a" });
    expect(mocked.calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(mocked.calls[0]?.headers.get("X-Goog-Api-Key")).toBe("key-123");
  });

  test("non-2xx responses raise ApiError carrying status and body", async () => {
    const { client } = makeClient(() => ({
      status: 404,
      body: JSON.stringify({ code: 404, message: "No such API" }),
    }));
    try {
      await client.getApi({ project: "p", location: "l", api: "missing" });
      throw new Error("expected ApiError");
    } catch (error) {
      expect(error instanceof ApiError).toBe(true);
      const apiError = error as ApiError;
      expect(apiError.status).toBe(404);
      expect((apiError.body as { message?: string }).message).toBe("No such API");
    }
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    let attempt = 0;
    const mocked = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return { status: 503, body: JSON.stringify({ code: 503 }) };
      }
      return { body: JSON.stringify({ name: "artifact-1" }) };
    });
    const client = new OrchidClient({ baseUrl: BASE, fetch: mocked.fetch, maxRetries: 1, baseDelayMs: 1 });
    const artifact = await client.getArtifact({ project: "p", location: "l", artifact: "artifact-1" });
    expect(artifact.name).toBe("artifact-1");
    expect(mocked.calls.length).toBe(2);
  });

  test("rejects header values containing CRLF sequences", async () => {
    const mocked = mockFetch(() => ({ body: "{}" }));
    const client = new OrchidClient({
      baseUrl: BASE,
      fetch: mocked.fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
    });
    await expect(client.getApi({ project: "p", location: "l", api: "a" })).rejects.toThrow(/CRLF/);
    expect(mocked.calls.length).toBe(0);
  });

  test("createClient returns a configured OrchidClient", () => {
    const client = createClient({ baseUrl: BASE });
    expect(client).toBeInstanceOf(OrchidClient);
    expect(client.baseUrl).toBe(BASE);
  });
});

describe("MCP tools", () => {
  test("covers every SDK endpoint with a Zod schema and an executable handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const entry of MCP_TOOLS) {
      expect(sdkKeys.has(`${entry.method} ${entry.path}`)).toBe(true);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(typeof entry.handler).toBe("function");
    }
  });

  test("tool names are unique", () => {
    const names = MCP_TOOLS.map((entry) => entry.name);
    expect(new Set(names).size).toBe(names.length);
  });

  test("get_api handler calls the SDK and returns text content", async () => {
    const mocked = mockFetch(() => ({ body: JSON.stringify({ displayName: "Demo" }) }));
    const client = new OrchidClient({ baseUrl: BASE, fetch: mocked.fetch });
    const server = createMcpServer(client);
    const result = await server.callTool("get_api", { project: "p", location: "l", api: "a" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ displayName: "Demo" }));
    expect(mocked.calls[0]?.url).toBe(`${BASE}/v1/projects/p/locations/l/apis/a`);
  });

  test("rollback_api_spec binds the body through the SDK", async () => {
    const mocked = mockFetch(() => ({ body: JSON.stringify({ name: "spec-1", revisionId: "r2" }) }));
    const client = new OrchidClient({ baseUrl: BASE, fetch: mocked.fetch });
    const server = createMcpServer(client);
    const result = await server.callTool("rollback_api_spec", {
      project: "p",
      location: "l",
      api: "a",
      version: "v",
      spec: "s",
      rollback: { name: "spec-1", revisionId: "r2" },
    });
    expect(result.isError).toBeUndefined();
    expect(mocked.calls[0]?.method).toBe("POST");
    expect(new URL(mocked.calls[0]?.url ?? "").pathname).toBe(
      "/v1/projects/p/locations/l/apis/a/versions/v/specs/s:rollback"
    );
    expect(mocked.calls[0]?.body).toBe(JSON.stringify({ name: "spec-1", revisionId: "r2" }));
  });

  test("invalid input is rejected by the strict Zod schema without a request", async () => {
    const mocked = mockFetch(() => ({ body: "{}" }));
    const client = new OrchidClient({ baseUrl: BASE, fetch: mocked.fetch });
    const server = createMcpServer(client);
    const result = await server.callTool("get_api", { project: "p", unexpected: true });
    expect(result.isError).toBe(true);
    expect(mocked.calls.length).toBe(0);
  });

  test("SDK failures surface as an error result", async () => {
    const mocked = mockFetch(() => ({ status: 500, body: JSON.stringify({ code: 500 }) }));
    const client = new OrchidClient({ baseUrl: BASE, fetch: mocked.fetch, maxRetries: 0 });
    const server = createMcpServer(client);
    const result = await server.callTool("list_apis", { project: "p", location: "l" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const mocked = mockFetch(() => ({ body: "{}" }));
    const server = createMcpServer(new OrchidClient({ baseUrl: BASE, fetch: mocked.fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
  });
});
