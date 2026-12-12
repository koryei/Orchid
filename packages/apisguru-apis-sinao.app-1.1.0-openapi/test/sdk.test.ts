import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  SinaoClient,
  buildInputSchema,
  createMcpServer,
  pathParamNames,
} from "../src/index";

type Handler = (request: Request) => Response | Promise<Response>;

const calls: { method: string; path: string; query: string; auth: string | null; body: string }[] = [];
let server: ReturnType<typeof Bun.serve> | null = null;
let baseUrl = "";
let handler: Handler = () => new Response("{}", { status: 200 });

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      const body = await request.text();
      calls.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        auth: request.headers.get("authorization"),
        body,
      });
      return handler(request);
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}/v1`;
});

afterAll(() => {
  server?.stop(true);
});

function client(options: Partial<ConstructorParameters<typeof SinaoClient>[0]> = {}): SinaoClient {
  return new SinaoClient({ baseUrl, maxRetries: 1, baseDelayMs: 1, ...options });
}

describe("SDK", () => {
  test("covers 100% of the OpenAPI operations with unique entries", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.length).toBe(281);
    expect(SDK_ENDPOINTS.some((e) => e.method === "GET" && e.path === "/apps/{appId}/quotes/{id}/pdf")).toBe(true);
    expect(SDK_ENDPOINTS.some((e) => e.method === "GET" && e.path === "/services/vies/{siren}")).toBe(true);
  });

  test("GET substitutes path params, sends query params and bearer auth", async () => {
    handler = () => Response.json({ id: 7, name: "Acme" });
    const sdk = client({ apiKey: "secret-token" });
    const data = await sdk.call<{ id: number; name: string }>("GET", "/apps/{appId}/persons/{id}", {
      pathParams: { appId: 3, id: 7 },
      query: { limit: 5, search: "acme" },
    });
    expect(data.id).toBe(7);
    const last = calls[calls.length - 1];
    expect(last?.method).toBe("GET");
    expect(last?.path).toBe("/v1/apps/3/persons/7");
    expect(last?.query).toContain("limit=5");
    expect(last?.query).toContain("search=acme");
    expect(last?.auth).toBe("Bearer secret-token");
  });

  test("POST serialises the JSON body", async () => {
    handler = () => Response.json({ ok: true });
    const sdk = client();
    await sdk.call("POST", "/login", { query: { email: "a@b.co" }, body: { password: "x" } });
    const last = calls[calls.length - 1];
    expect(last?.method).toBe("POST");
    expect(last?.body).toBe('{"password":"x"}');
  });

  test("retries 429 responses then succeeds", async () => {
    let attempts = 0;
    handler = () => {
      attempts += 1;
      if (attempts === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "1" } });
      }
      return Response.json({ ok: true });
    };
    const sdk = client({ maxRetries: 2 });
    expect(await sdk.call<{ ok: boolean }>("GET", "/ping")).toEqual({ ok: true });
    expect(attempts).toBe(2);
  });

  test("throws ApiError on 404 and rejects unknown endpoints", async () => {
    handler = () => new Response("missing", { status: 404 });
    const sdk = client({ maxRetries: 0 });
    const error = await sdk.call("GET", "/me").catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    await expect(sdk.call("GET", "/does/not/exist")).rejects.toThrow("Unknown endpoint");
  });

  test("rejects CRLF header injection and missing path params", () => {
    const sdk = client({ headers: { "X-Bad": "value\r\nInjected: 1" } });
    expect(() => sdk.buildUrl("/apps/{appId}", {})).toThrow("Missing path parameter");
    expect(() => sdk.buildUrl("/apps/{appId}", { appId: 1 })).not.toThrow();
    return expect(sdk.call("GET", "/me")).rejects.toThrow("CRLF");
  });
});

describe("MCP", () => {
  test("exposes one tool per endpoint with a strict Zod schema", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
    const schema = buildInputSchema("/apps/{appId}/quotes/{id}/pdf");
    expect(pathParamNames("/apps/{appId}/quotes/{id}/pdf")).toEqual(["appId", "id"]);
    expect(schema.safeParse({ appId: 1, id: 2 }).success).toBe(true);
    expect(schema.safeParse({ appId: 1 }).success).toBe(false);
    expect(schema.safeParse({ appId: 1, id: 2, extra: true }).success).toBe(false);
  });

  test("handler dispatches through the SDK client", async () => {
    handler = () => Response.json({ id: 42 });
    const mcp = createMcpServer(client({ apiKey: "k" }));
    const tool = mcp.tools.find((t) => t.method === "GET" && t.path === "/apps/{appId}/persons/{id}");
    expect(tool).toBeDefined();
    const result = await mcp.callTool(tool?.name ?? "", { appId: 1, id: 42, query: { limit: 1 } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"id":42}');
    const last = calls[calls.length - 1];
    expect(last?.path).toBe("/v1/apps/1/persons/42");
  });

  test("handler reports schema errors and unknown tools", async () => {
    const mcp = createMcpServer(client());
    const tool = mcp.tools.find((t) => t.path === "/apps/{appId}/ping");
    const invalid = await tool?.handler({});
    expect(invalid?.isError).toBe(true);
    const unknown = await mcp.callTool("nope", {});
    expect(unknown.isError).toBe(true);
    expect(mcp.listTools().length).toBe(mcp.tools.length);
  });
});
