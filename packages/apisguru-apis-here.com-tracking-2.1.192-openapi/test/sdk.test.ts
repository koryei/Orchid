import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";

import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { GENERATED_OPERATIONS, type GeneratedOperation } from "../src/endpoints.generated";

const SPEC_PATH = path.resolve(
  import.meta.dir,
  "../../../specs/valid/apisguru-apis-here.com-tracking-2.1.192-openapi.json"
);

interface Captured {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

function makeFetch(
  responder: (captured: Captured) => Response | Promise<Response>
): { fetch: (input: string | URL | Request, init?: RequestInit) => Promise<Response>; calls: Captured[] } {
  const calls: Captured[] = [];
  const fetchFn = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = input instanceof Request ? input.url : input.toString();
    const headers = new Headers(init?.headers ?? {});
    const body = typeof init?.body === "string" ? init.body : undefined;
    const captured: Captured = { url, method: init?.method ?? "GET", headers, body };
    calls.push(captured);
    return responder(captured);
  };
  return { fetch: fetchFn, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function minimalInput(operation: GeneratedOperation): Record<string, unknown> {
  if (operation.pathParams.length === 0) {
    return {};
  }
  const pathParams: Record<string, string> = {};
  for (const name of operation.pathParams) {
    pathParams[name] = `sample-${name}`;
  }
  return { pathParams };
}

function specOperations(): { method: string; path: string }[] {
  const doc = JSON.parse(fs.readFileSync(SPEC_PATH, "utf8")) as {
    paths: Record<string, Record<string, unknown>>;
  };
  const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
  const out: { method: string; path: string }[] = [];
  for (const [p, item] of Object.entries(doc.paths)) {
    for (const m of methods) {
      if (item[m] && typeof item[m] === "object") {
        out.push({ method: m.toUpperCase(), path: p });
      }
    }
  }
  return out;
}

describe("endpoint parity", () => {
  test("SDK_ENDPOINTS covers 100% of the OpenAPI operations", () => {
    const spec = specOperations();
    const sdk = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(spec.length).toBeGreaterThan(200);
    for (const op of spec) {
      expect(sdk.has(`${op.method} ${op.path}`)).toBe(true);
    }
    expect(SDK_ENDPOINTS.length).toBe(spec.length);
  });

  test("MCP_TOOLS covers 100% of the OpenAPI operations with strict schemas and handlers", () => {
    const spec = specOperations();
    const mcp = new Set(MCP_TOOLS.map((t) => `${t.method.toUpperCase()} ${t.path}`));
    for (const op of spec) {
      expect(mcp.has(`${op.method} ${op.path}`)).toBe(true);
    }
    expect(MCP_TOOLS.length).toBe(spec.length);

    const names = new Set(MCP_TOOLS.map((t) => t.name));
    expect(names.size).toBe(MCP_TOOLS.length);

    for (let i = 0; i < MCP_TOOLS.length; i += 1) {
      const tool = MCP_TOOLS[i];
      const operation = GENERATED_OPERATIONS[i];
      expect(tool).toBeDefined();
      expect(operation).toBeDefined();
      expect(typeof tool?.handler).toBe("function");
      expect(tool?.inputSchema.safeParse(minimalInput(operation as GeneratedOperation)).success).toBe(true);
      expect(tool?.inputSchema.safeParse({ unexpectedField: 1 }).success).toBe(false);
    }
  });

  test("generated operations expose unique operation ids", () => {
    const ids = new Set(GENERATED_OPERATIONS.map((o) => o.operationId));
    expect(ids.size).toBe(GENERATED_OPERATIONS.length);
  });
});

describe("SDK requests", () => {
  test("GET builds the URL with query parameters and bearer auth", async () => {
    const { fetch, calls } = makeFetch(() => json({ count: 1, data: [] }));
    const client = new OrchidClient({ token: "secret-token", fetch });
    const result = await client.call("get_/events/v3", { query: { count: 5, eventSource: "geofence" } });

    expect(result).toEqual({ count: 1, data: [] });
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url).toBe("https://tracking.api.here.com/events/v3?count=5&eventSource=geofence");
    expect(call?.headers.get("authorization")).toBe("Bearer secret-token");
  });

  test("path parameters are substituted and encoded", async () => {
    const { fetch, calls } = makeFetch(() => json({ trackingId: "HERE-1" }));
    const client = new OrchidClient({ fetch });
    await client.call("get_/aliases/v2/{trackingId}", {
      pathParams: { trackingId: "HERE 1/2" },
      query: { appId: "app-12345678" },
    });
    expect(calls[0]?.url).toBe(
      "https://tracking.api.here.com/aliases/v2/HERE%201%2F2?appId=app-12345678"
    );
  });

  test("missing path parameter is rejected before any request", async () => {
    const { fetch, calls } = makeFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.call("get_/aliases/v2/{trackingId}")).rejects.toThrow(
      "Missing path parameter: trackingId"
    );
    expect(calls).toHaveLength(0);
  });

  test("JSON request bodies are serialized for mutating operations", async () => {
    const { fetch, calls } = makeFetch(() => new Response(null, { status: 201 }));
    const client = new OrchidClient({ fetch });
    const payload = { name: "Warehouse", type: "circle" };
    await client.call("post_/geofences/v2", { body: payload, headers: { "X-Request-Id": "req-1" } });

    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("content-type")).toBe("application/json");
    expect(calls[0]?.headers.get("x-request-id")).toBe("req-1");
    expect(calls[0]?.body).toBe(JSON.stringify(payload));
  });

  test("retries 429 responses honoring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = makeFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response(JSON.stringify({ error: "Too Many Requests" }), {
          status: 429,
          headers: { "content-type": "application/json", "retry-after": "0" },
        });
      }
      return json({ message: "healthy" });
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1 });
    const result = await client.call("get_/events/v3/health");

    expect(result).toEqual({ message: "healthy" });
    expect(calls).toHaveLength(2);
  });

  test("throws ApiError for non-retryable error responses", async () => {
    const { fetch } = makeFetch(() => json({ error: "Not Found", code: 404 }, 404));
    const client = new OrchidClient({ fetch });
    const error = await client
      .call("get_/geofences/v2/{geofenceId}", {
        pathParams: { geofenceId: "0d994f31-ceea-42e4-96a5-4484585c3802" },
      })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect((error as ApiError).body).toEqual({ error: "Not Found", code: 404 });
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = makeFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(
      client.call("get_/events/v3/health", { headers: { "X-Evil": "a\r\nInjected: 1" } })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects unknown operation ids and exposes operation metadata", async () => {
    const { fetch } = makeFetch(() => json({}));
    const client = createClient({ fetch });
    await expect(client.call("nope")).rejects.toThrow("Unknown operationId: nope");
    expect(client.operation("get_/events/v3/health")).toEqual({
      method: "GET",
      path: "/events/v3/health",
      operationId: "get_/events/v3/health",
    });
  });
});

describe("MCP tools", () => {
  test("tool handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = makeFetch(() => json({ message: "healthy" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const tool = server.tools.find((t) => t.operationId === "get_/events/v3/health");
    expect(tool).toBeDefined();

    const result = await server.callTool(tool?.name ?? "", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"message":"healthy"}');
    expect(calls[0]?.url).toBe("https://tracking.api.here.com/events/v3/health");
  });

  test("tool handler rejects invalid input through the strict Zod schema", async () => {
    const { fetch, calls } = makeFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const tool = server.tools.find((t) => t.operationId === "get_/aliases/v2/{trackingId}");
    expect(tool).toBeDefined();

    const result = await server.callTool(tool?.name ?? "", { pathParams: { wrong: "x" } });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("tool handler surfaces HTTP failures as error results", async () => {
    const { fetch } = makeFetch(() => json({ error: "Forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const tool = server.tools.find((t) => t.operationId === "get_/rules/v4");
    expect(tool).toBeDefined();
    const result = await server.callTool(tool?.name ?? "", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("403: HTTP 403 for GET /rules/v4");
  });
});
