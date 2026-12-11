import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  MCP_TOOLS,
  OrchidApiError,
  SDK_ENDPOINTS,
  buildQueryString,
  createClient,
  createMcpServer,
  pathParamsOf,
  resolvePath,
} from "../src/index";

interface Captured {
  method: string;
  path: string;
  query: string;
  authorization: string | null;
  body: string;
}

const captured: Captured[] = [];
let server: ReturnType<typeof Bun.serve>;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = await request.text();
      if (url.pathname.startsWith("/fail")) {
        return Response.json({ error: "boom" }, { status: 503 });
      }
      if (url.pathname === "/text") {
        return new Response("plain", { status: 200, headers: { "content-type": "text/plain" } });
      }
      captured.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        authorization: request.headers.get("authorization"),
        body,
      });
      return Response.json({ ok: true, method: request.method, path: url.pathname, query: url.search });
    },
  });
});

afterAll(() => {
  server.stop(true);
});

function baseUrl(): string {
  return `http://localhost:${server.port}`;
}

describe("sdk client", () => {
  test("sends GET with bearer token and parses JSON", async () => {
    const client = createClient({ baseUrl: baseUrl(), accessToken: "token-123" });
    const res = await client.request("GET", "/{realm}/users", { pathParams: { realm: "master" } });
    expect(res.status).toBe(200);
    const data = res.data as { ok: boolean; path: string };
    expect(data.ok).toBe(true);
    expect(data.path).toBe("/master/users");
    expect(captured.at(-1)?.authorization).toBe("Bearer token-123");
  });

  test("encodes path parameters and serializes query strings", async () => {
    const client = createClient({ baseUrl: baseUrl() });
    await client.request("GET", "/{realm}/groups/{id}", {
      pathParams: { realm: "my realm", id: "a/b" },
      query: { first: 0, max: 10, brief: true, types: ["a", "b"], skip: undefined },
    });
    const last = captured.at(-1);
    expect(last?.path).toBe("/my%20realm/groups/a%2Fb");
    expect(last?.query).toBe("?first=0&max=10&brief=true&types=a&types=b");
  });

  test("posts a JSON body with content type", async () => {
    const client = createClient({ baseUrl: baseUrl() });
    await client.request("POST", "/{realm}/clients", { pathParams: { realm: "master" }, body: { clientId: "demo" } });
    const last = captured.at(-1);
    expect(last?.method).toBe("POST");
    expect(last?.body).toBe(JSON.stringify({ clientId: "demo" }));
  });

  test("throws OrchidApiError on non-2xx responses", async () => {
    const client = createClient({ baseUrl: `${baseUrl()}/fail` });
    let caught: unknown;
    try {
      await client.request("GET", "/");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(OrchidApiError);
    expect((caught as OrchidApiError).status).toBe(503);
  });

  test("returns raw text when the response is not JSON", async () => {
    const client = createClient({ baseUrl: baseUrl() });
    const res = await client.request<string>("GET", "/text");
    expect(res.data).toBe("plain");
  });

  test("aborts when the request exceeds the timeout", async () => {
    const slow = Bun.serve({
      port: 0,
      async fetch() {
        await new Promise((resolve) => setTimeout(resolve, 50));
        return Response.json({ ok: true });
      },
    });
    try {
      const client = createClient({ baseUrl: `http://localhost:${slow.port}`, timeoutMs: 5 });
      let failed = false;
      try {
        await client.request("GET", "/");
      } catch {
        failed = true;
      }
      expect(failed).toBe(true);
    } finally {
      slow.stop(true);
    }
  });
});

describe("endpoint table", () => {
  test("exposes a unique operation id per endpoint", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(200);
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("resolves path params and builds query strings", () => {
    expect(pathParamsOf("/{realm}/users/{id}")).toEqual(["realm", "id"]);
    expect(resolvePath("/{realm}/users/{id}", { realm: "master", id: 7 })).toBe("/master/users/7");
    expect(() => resolvePath("/{realm}", {})).toThrow();
    expect(buildQueryString({ a: 1, b: undefined })).toBe("?a=1");
    expect(buildQueryString({})).toBe("");
  });
});

describe("mcp tools", () => {
  test("every tool has a zod schema with safeParse and a handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("handler issues the matching HTTP request", async () => {
    const mcp = createMcpServer({ baseUrl: baseUrl(), accessToken: "mcp-token" });
    const tool = mcp.tools.find((candidate) => candidate.path === "/{realm}/groups/{id}" && candidate.method === "GET");
    expect(tool).toBeDefined();
    const result = await mcp.call(tool?.name ?? "", { realm: "master", id: "g1" });
    expect(result.isError).toBeUndefined();
    const payload = JSON.parse(result.content[0]?.text ?? "{}") as { status: number; data: { path: string } };
    expect(payload.status).toBe(200);
    expect(payload.data.path).toBe("/master/groups/g1");
    expect(captured.at(-1)?.authorization).toBe("Bearer mcp-token");
  });

  test("handler reports errors instead of throwing", async () => {
    const mcp = createMcpServer({ baseUrl: `${baseUrl()}/fail` });
    const first = mcp.tools[0];
    expect(first).toBeDefined();
    const result = await mcp.call(first?.name ?? "", {});
    expect(result.isError).toBe(true);
  });

  test("unknown tool names are rejected", async () => {
    const mcp = createMcpServer({ baseUrl: baseUrl() });
    let failed = false;
    try {
      await mcp.call("doesNotExist", {});
    } catch {
      failed = true;
    }
    expect(failed).toBe(true);
  });
});
