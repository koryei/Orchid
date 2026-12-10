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

const BASE = "https://registry.example.com/apis/registry/v2";

function makeClient(responder: (captured: Captured) => MockResponse): {
  client: OrchidClient;
  calls: Captured[];
} {
  const mocked = mockFetch(responder);
  const client = new OrchidClient({ baseUrl: BASE, fetch: mocked.fetch, maxRetries: 0 });
  return { client, calls: mocked.calls };
}

describe("SDK endpoints manifest", () => {
  test("exposes the full v2 operation set with unique method/path pairs", () => {
    expect(SDK_ENDPOINTS.length).toBe(65);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
    expect(keys).toContain("GET /system/info");
    expect(keys).toContain("GET /ids/contentHashes/{contentHash}/");
  });
});

describe("OrchidClient HTTP behaviour", () => {
  test("GET /system/info parses the JSON body", async () => {
    const { client, calls } = makeClient(() => ({
      body: JSON.stringify({ name: "Apicurio Registry", version: "2.4.0.Final" }),
    }));
    const info = await client.getSystemInfo();
    expect(info.version).toBe("2.4.0.Final");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`${BASE}/system/info`);
  });

  test("path and query parameters are encoded into the request URL", async () => {
    const { client, calls } = makeClient(() => ({ body: "{}" }));
    await client.getArtifactVersion("my group", "artifact/1", "3.1.6", { dereference: true });
    const url = calls[0]?.url ?? "";
    expect(url).toBe(
      `${BASE}/groups/my%20group/artifacts/artifact%2F1/versions/3.1.6?dereference=true`
    );
  });

  test("array query parameters are appended once per value", async () => {
    const { client, calls } = makeClient(() => ({ body: JSON.stringify({ count: 0, artifacts: [] }) }));
    await client.searchArtifacts({ labels: ["a", "b"], limit: 5 });
    const parsed = new URL(calls[0]?.url ?? "");
    expect(parsed.searchParams.getAll("labels")).toEqual(["a", "b"]);
    expect(parsed.searchParams.get("limit")).toBe("5");
  });

  test("request bodies and artifact headers are serialized", async () => {
    const { client, calls } = makeClient(() => ({
      body: JSON.stringify({ id: "widget", type: "OPENAPI", version: "1" }),
    }));
    await client.createArtifact(
      "default",
      { openapi: "3.0.2" },
      { artifactId: "widget", artifactType: "OPENAPI", ifExists: "RETURN" }
    );
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("X-Registry-ArtifactId")).toBe("widget");
    expect(calls[0]?.headers.get("X-Registry-ArtifactType")).toBe("OPENAPI");
    expect(calls[0]?.body).toBe(JSON.stringify({ openapi: "3.0.2" }));
    expect(calls[0]?.url).toBe(`${BASE}/groups/default/artifacts?ifExists=RETURN`);
  });

  test("empty 204 responses resolve with no value", async () => {
    const { client } = makeClient(() => ({ status: 204, body: "" }));
    await expect(client.deleteArtifact("default", "widget")).resolves.toBeUndefined();
  });

  test("non-2xx responses raise ApiError carrying status and body", async () => {
    const { client } = makeClient(() => ({
      status: 404,
      body: JSON.stringify({ error_code: 404, message: "No artifact" }),
    }));
    try {
      await client.getGroupById("missing");
      throw new Error("expected ApiError");
    } catch (error) {
      expect(error instanceof ApiError).toBe(true);
      const apiError = error as ApiError;
      expect(apiError.status).toBe(404);
      expect((apiError.body as { message?: string }).message).toBe("No artifact");
    }
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    let attempt = 0;
    const mocked = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return { status: 503, body: JSON.stringify({ error_code: 503 }) };
      }
      return { body: JSON.stringify({ username: "dprince" }) };
    });
    const client = new OrchidClient({
      baseUrl: BASE,
      fetch: mocked.fetch,
      maxRetries: 1,
      baseDelayMs: 1,
    });
    const user = await client.getCurrentUserInfo();
    expect(user.username).toBe("dprince");
    expect(mocked.calls.length).toBe(2);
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

  test("get_system_info handler calls the SDK and returns text content", async () => {
    const mocked = mockFetch(() => ({ body: JSON.stringify({ version: "2.4.0.Final" }) }));
    const client = new OrchidClient({ baseUrl: BASE, fetch: mocked.fetch });
    const server = createMcpServer(client);
    const result = await server.callTool("get_system_info", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ version: "2.4.0.Final" }));
    expect(mocked.calls[0]?.url).toBe(`${BASE}/system/info`);
  });

  test("get_artifact_metadata binds path parameters through the SDK", async () => {
    const mocked = mockFetch(() => ({ body: JSON.stringify({ id: "widget", version: "2" }) }));
    const client = new OrchidClient({ baseUrl: BASE, fetch: mocked.fetch });
    const server = createMcpServer(client);
    const result = await server.callTool("get_artifact_metadata", { groupId: "g1", artifactId: "widget" });
    expect(result.content[0]?.text).toBe(JSON.stringify({ id: "widget", version: "2" }));
    expect(mocked.calls[0]?.url).toBe(`${BASE}/groups/g1/artifacts/widget/meta`);
  });

  test("invalid input is rejected by the strict Zod schema without a request", async () => {
    const mocked = mockFetch(() => ({ body: "{}" }));
    const client = new OrchidClient({ baseUrl: BASE, fetch: mocked.fetch });
    const server = createMcpServer(client);
    const result = await server.callTool("get_group_by_id", { unexpected: true });
    expect(result.isError).toBe(true);
    expect(mocked.calls.length).toBe(0);
  });

  test("SDK failures surface as an error result", async () => {
    const mocked = mockFetch(() => ({ status: 500, body: JSON.stringify({ error_code: 500 }) }));
    const client = new OrchidClient({ baseUrl: BASE, fetch: mocked.fetch, maxRetries: 0 });
    const server = createMcpServer(client);
    const result = await server.callTool("get_resource_limits", {});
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
