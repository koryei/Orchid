import { describe, expect, test } from "bun:test";
import {
  ApiGatewayManagementApiError,
  ApiGatewayManagementClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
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

const BASE = "https://execute-api.us-east-1.amazonaws.com";
const CONN = "abc123=";

describe("ApiGatewayManagementClient", () => {
  test("defaults to the execute-api us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/@connections/x")).toBe(`${BASE}/@connections/x`);
    expect(new ApiGatewayManagementClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://execute-api.eu-west-1.amazonaws.com/"
    );
  });

  test("getConnection GETs the connection path and returns the parsed identity", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        ConnectedAt: "2024-01-01T00:00:00Z",
        Identity: { SourceIp: "10.0.0.1", UserAgent: "bun" },
        LastActiveAt: "2024-01-01T00:00:05Z",
      })
    );
    const client = new ApiGatewayManagementClient({
      fetch,
      headers: { Authorization: "AWS4-HMAC-SHA256 Credential=x" },
    });

    const res = await client.getConnection(CONN);

    expect(res.Identity?.SourceIp).toBe("10.0.0.1");
    expect(res.LastActiveAt).toBe("2024-01-01T00:00:05Z");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/@connections/${encodeURIComponent(CONN)}`);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
    expect(call.headers.get("Authorization")).toContain("AWS4-HMAC-SHA256");
  });

  test("postToConnection POSTs the Data payload as JSON", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new ApiGatewayManagementClient({ fetch });

    await client.postToConnection(CONN, { Data: "hello" });

    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/@connections/${encodeURIComponent(CONN)}`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}") as JsonObject).toEqual({ Data: "hello" });
  });

  test("deleteConnection DELETEs and resolves on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new ApiGatewayManagementClient({ fetch });

    await client.deleteConnection(CONN);

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/@connections/${encodeURIComponent(CONN)}`);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Identity: { SourceIp: "10.0.0.2", UserAgent: "bun" } });
    });
    const client = new ApiGatewayManagementClient({ fetch, maxRetries: 2 });

    const res = await client.getConnection(CONN);

    expect(res.Identity?.SourceIp).toBe("10.0.0.2");
    expect(calls).toHaveLength(2);
  });

  test("throws ApiGatewayManagementApiError with the parsed body on a 410 Gone", async () => {
    const { fetch, calls } = mockFetch(() => json({ __type: "GoneException", message: "gone" }, 410));
    const client = new ApiGatewayManagementClient({ fetch });

    let caught: unknown;
    try {
      await client.postToConnection(CONN, { Data: "x" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ApiGatewayManagementApiError);
    const apiError = caught as ApiGatewayManagementApiError;
    expect(apiError.status).toBe(410);
    expect((apiError.body as JsonObject).message).toBe("gone");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new ApiGatewayManagementClient({ fetch, maxRetries: 1 });

    await expect(client.getConnection(CONN)).rejects.toBeInstanceOf(ApiGatewayManagementApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ApiGatewayManagementClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getConnection(CONN)).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ApiGatewayManagementClient({
      fetch,
      maxRetries: 0,
      signal: controller.signal,
    });
    controller.abort();

    await expect(client.postToConnection(CONN, { Data: "x" })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
  });

  test("rejects an empty connection id and non-string Data before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ApiGatewayManagementClient({ fetch });

    expect(() => client.getConnection("")).toThrow(/connectionId/);
    expect(() => client.postToConnection(CONN, { Data: 1 as unknown as string })).toThrow(
      /Data must be a string/
    );
    expect(calls).toHaveLength(0);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const concrete = endpoint.path.replace("{connectionId}", encodeURIComponent(CONN));
      const url = new URL(client.buildUrl(concrete));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe(concrete);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 3 unique operations on the connection resource", () => {
    expect(SDK_ENDPOINTS).toHaveLength(3);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(3);
    expect([...keys].sort()).toEqual([
      "DELETE /@connections/{connectionId}",
      "GET /@connections/{connectionId}",
      "POST /@connections/{connectionId}",
    ]);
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
    expect(findTool("GetConnection")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetConnection")?.inputSchema.safeParse({ connectionId: CONN }).success).toBe(
      true
    );
    expect(findTool("PostToConnection")?.inputSchema.safeParse({ connectionId: CONN }).success).toBe(
      false
    );
    expect(
      findTool("PostToConnection")?.inputSchema.safeParse({
        connectionId: CONN,
        Data: "a".repeat(131073),
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Identity: { SourceIp: "10.0.0.3", UserAgent: "mcp" } })
    );
    const client = new ApiGatewayManagementClient({ fetch });

    const res = await callTool("GetConnection", { connectionId: CONN }, client);

    const info = res as { Identity?: { SourceIp?: string } };
    expect(info.Identity?.SourceIp).toBe("10.0.0.3");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/@connections/${encodeURIComponent(CONN)}`);
    expect(call.method).toBe("GET");
  });

  test("PostToConnection handler forwards the Data payload", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new ApiGatewayManagementClient({ fetch });

    await callTool("PostToConnection", { connectionId: CONN, Data: "ping" }, client);

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(JSON.parse(call.body ?? "{}") as JsonObject).toEqual({ Data: "ping" });
  });

  test("DeleteConnection handler issues a DELETE", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new ApiGatewayManagementClient({ fetch });

    await callTool("DeleteConnection", { connectionId: CONN }, client);

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/@connections/${encodeURIComponent(CONN)}`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ApiGatewayManagementClient({ fetch });

    await expect(callTool("GetConnection", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
