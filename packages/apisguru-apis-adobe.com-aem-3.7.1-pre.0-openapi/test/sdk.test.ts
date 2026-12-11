import { describe, expect, test } from "bun:test";
import { ApiError, AemClient, SDK_ENDPOINTS, responseKindOf, sealed } from "../src/client";
import { MCP_TOOLS, createMcpTools, createMcpServer } from "../src/mcp";

interface Recorded {
  readonly method: string;
  readonly url: URL;
  readonly headers: Headers;
  readonly body: unknown;
}

function mockFetch(
  replies: readonly { status?: number; body?: string; headers?: Record<string, string> }[]
): { fetch: typeof fetch; calls: Recorded[] } {
  const calls: Recorded[] = [];
  let index = 0;
  const fetchImpl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = input instanceof URL ? input : new URL(String(input));
    calls.push({
      method: init?.method ?? "GET",
      url,
      headers: new Headers(init?.headers),
      body: init?.body,
    });
    const reply = replies[Math.min(index, replies.length - 1)] ?? { status: 200, body: "" };
    index += 1;
    return new Response(reply.body ?? "", {
      status: reply.status ?? 200,
      headers: reply.headers ?? {},
    });
  };
  return { fetch: fetchImpl as typeof fetch, calls };
}

describe("SDK_ENDPOINTS", () => {
  test("covers every AEM operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("POST /.cqactions.html");
    expect(keys).toContain("GET /bin/querybuilder.json");
    expect(keys).toContain("DELETE /{path}/{name}");
    expect(keys).toContain("POST /{intermediatePath}/{authorizableId}.ks.html");
    expect(SDK_ENDPOINTS.length).toBe(48);
  });

  test("declares path parameters as required and templated", () => {
    for (const endpoint of SDK_ENDPOINTS) {
      const placeholders: string[] = [];
      for (const match of endpoint.path.matchAll(/\{([^}]+)\}/g)) {
        placeholders.push(match[1] ?? "");
      }
      const declared = endpoint.params.filter((param) => param.in === "path").map((param) => param.name);
      expect(declared.slice().sort()).toEqual(placeholders.slice().sort());
      for (const param of endpoint.params) {
        if (param.in === "path") expect(param.required).toBe(true);
      }
    }
  });
});

describe("AemClient", () => {
  test("builds an origin-locked URL with encoded path params and query values", () => {
    const client = new AemClient({ baseUrl: "http://localhost:4502" });
    const url = client.buildUrl(
      "/etc/packages/{group}/{name}-{version}.zip",
      { group: "my packages", name: "core", version: "1.0" },
      { draft: true, limit: 5 }
    );
    expect(url.origin).toBe("http://localhost:4502");
    expect(url.pathname).toBe("/etc/packages/my%20packages/core-1.0.zip");
    expect(url.searchParams.get("draft")).toBe("true");
    expect(url.searchParams.get("limit")).toBe("5");
  });

  test("rejects path traversal and unsafe parameter names", () => {
    const client = new AemClient();
    expect(client.buildUrl("/{path}/{name}", { path: "../../etc", name: "x" }).pathname).toBe("/..%2F..%2Fetc/x");
    expect(() => sealed({ safe: "x" })).not.toThrow();
    expect(() => sealed(JSON.parse('{"__proto__": "evil"}') as Record<string, string>)).toThrow();
    expect(() => sealed({ constructor: "evil" })).toThrow();
    expect(() => client.buildUrl("/{path}", {})).toThrow("Missing required path parameter");
  });

  test("sends basic auth, decodes JSON, and forwards query params", async () => {
    const mock = mockFetch([{ status: 200, body: JSON.stringify({ status: "ok" }) }]);
    const client = new AemClient({ baseUrl: "http://aem.local", username: "admin", password: "admin", fetch: mock.fetch });
    const result = await client.call<{ status: string }>({
      method: "GET",
      path: "/system/console/bundles/{name}.json",
      params: { path: { name: "org.apache.sling" }, query: { verbose: true } },
    });
    expect(result.status).toBe("ok");
    expect(mock.calls).toHaveLength(1);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url.pathname).toBe("/system/console/bundles/org.apache.sling.json");
    expect(call?.url.searchParams.get("verbose")).toBe("true");
    expect(call?.headers.get("Authorization")).toBe(`Basic ${btoa("admin:admin")}`);
  });

  test("retries 503 responses and honours Retry-After", async () => {
    const mock = mockFetch([
      { status: 503, headers: { "Retry-After": "0" } },
      { status: 200, body: "recovered" },
    ]);
    const client = new AemClient({ baseUrl: "http://aem.local", fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.call<string>({ method: "GET", path: "/system/console/configMgr" });
    expect(result).toBe("recovered");
    expect(mock.calls).toHaveLength(2);
  });

  test("raises ApiError with the status for non-retryable failures", async () => {
    const mock = mockFetch([{ status: 404, body: "missing" }]);
    const client = new AemClient({ baseUrl: "http://aem.local", fetch: mock.fetch });
    const error = await client
      .call({ method: "GET", path: "/{path}/{name}", params: { path: { path: "content", name: "x" } } })
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
  });

  test("posts multipart form data", async () => {
    const mock = mockFetch([{ status: 200, body: "installed" }]);
    const client = new AemClient({ baseUrl: "http://aem.local", fetch: mock.fetch });
    const result = await client.call<string>({
      method: "POST",
      path: "/crx/packmgr/service/.json/{path}",
      params: { path: { path: "etc/packages" }, query: { cmd: "install" }, form: { package: new Blob(["zip"]) } },
    });
    expect(result).toBe("installed");
    expect(mock.calls[0]?.body).toBeInstanceOf(FormData);
  });

  test("classifies response kinds per operation", () => {
    expect(responseKindOf("/etc/packages/{group}/{name}-{version}.zip")).toBe("binary");
    expect(responseKindOf("/{intermediatePath}/{authorizableId}/keystore/store.p12")).toBe("binary");
    expect(responseKindOf("/crx/packmgr/installstatus.jsp")).toBe("text");
    expect(responseKindOf("/system/console/bundles/{name}.json")).toBe("json");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({}).success || tool.inputSchema.safeParse({}).error !== undefined).toBe(true);
      expect(typeof tool.handler).toBe("function");
    }
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
  });

  test("validates required parameters and executes handlers", async () => {
    const mock = mockFetch([{ status: 200, body: JSON.stringify(["product"]) }]);
    const client = new AemClient({ baseUrl: "http://aem.local", fetch: mock.fetch });
    const tools = createMcpTools(client);
    const info = tools.find((tool) => tool.operationId === "getAemProductInfo");
    expect(info).toBeDefined();
    const result = await info?.handler({});
    expect(result?.isError).toBeUndefined();
    expect(result?.content[0]?.text).toBe('["product"]');

    const tree = tools.find((tool) => tool.operationId === "postTreeActivation");
    const invalid = await tree?.handler({ path: "/content" });
    expect(invalid?.isError).toBe(true);
  });

  test("server routes callTool by name and reports unknown tools", async () => {
    const mock = mockFetch([{ status: 200, body: "ok" }]);
    const server = createMcpServer(new AemClient({ baseUrl: "http://aem.local", fetch: mock.fetch }));
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    const known = await server.callTool("get_login_page", {});
    expect(known.isError).toBeUndefined();
    const unknown = await server.callTool("nope", {});
    expect(unknown.isError).toBe(true);
  });
});
