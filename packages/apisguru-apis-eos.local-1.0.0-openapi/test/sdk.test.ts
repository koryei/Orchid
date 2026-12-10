import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { buildUrl, EosNetApiError, EosNetClient, SDK_ENDPOINTS } from "../src/client";
import { callMcpTool, MCP_TOOLS, MCP_TOOLS_BY_NAME } from "../src/mcp";
import type { PeerConnectionStatus } from "../src/types";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as unknown as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number; token?: string } = {}
): EosNetClient {
  return new EosNetClient({
    baseUrl: "http://eos.local",
    token: extra.token,
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const handshake = {
  agent: "net-api",
  chain_id: "a".repeat(64),
  generation: 7,
  head_id: "b".repeat(64),
  head_num: 128,
  key: "EOS6MRyAjQq8ud7hVNYcfnVPJqcVpscN5So8BhtHuGYqET5GDW5CV",
  last_irreversible_block_id: "c".repeat(64),
  last_irreversible_block_num: 120,
  network_version: 1212,
  node_id: "d".repeat(64),
  os: "linux",
  p2p_address: "127.0.0.1:9876",
  sig: "SIG_K1_Jzdpi5RCzHLGsQbpGhngLoQ2viLKZEHpup8hpMV2nPomhVEjfzi4uPv7Y4nPfmnfQWmnvcWiN1YKhnb6VyuMgDXrn8LpVh",
  time: "2024-05-01T12:00:00.000",
  token: "e".repeat(64),
};

describe("EosNetClient", () => {
  test("connect posts the endpoint body to /net/connect", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, "added connection"));
    const client = makeClient(fetch);
    const result = await client.connect({ endpoint: "127.0.0.1:9876" });
    expect(result).toBe("added connection");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("http://eos.local/net/connect");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ endpoint: "127.0.0.1:9876" });
  });

  test("connections posts an empty object and returns every peer status", async () => {
    const payload: PeerConnectionStatus[] = [
      { peer: "127.0.0.1:9876", connecting: false, syncing: true, last_handshake: handshake },
      { peer: "127.0.0.1:9877", connecting: true, syncing: false },
    ];
    const { fetch, calls } = mockTransport(() => jsonResponse(200, payload));
    const client = makeClient(fetch);
    const result = await client.connections();
    expect(result).toHaveLength(2);
    expect(result[0]?.last_handshake?.head_num).toBe(128);
    expect(result[1]?.connecting).toBe(true);
    expect(calls[0]?.url).toBe("http://eos.local/net/connections");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({});
  });

  test("disconnect sends the endpoint and returns the textual outcome", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, "connection removed"));
    const client = makeClient(fetch);
    await expect(client.disconnect({ endpoint: "http://peer.local:9876" })).resolves.toBe("connection removed");
    expect(calls[0]?.url).toBe("http://eos.local/net/disconnect");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ endpoint: "http://peer.local:9876" });
  });

  test("status returns the connection status of a single peer", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { peer: "127.0.0.1:9876", connecting: false, syncing: true, last_handshake: handshake })
    );
    const client = makeClient(fetch);
    const status = await client.status({ endpoint: "127.0.0.1:9876" });
    expect(status.peer).toBe("127.0.0.1:9876");
    expect(status.last_handshake?.token).toBe("e".repeat(64));
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("http://eos.local/net/status");
  });

  test("sends the configured bearer token as an Authorization header", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, []));
    const client = makeClient(fetch, { token: "net-api-token" });
    await client.connections();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer net-api-token");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: "unavailable" }) : jsonResponse(200, "added connection")
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    await expect(client.connect({ endpoint: "127.0.0.1:9876" })).resolves.toBe("added connection");
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(429, { error: "slow down" }, { "Retry-After": "0" }) : jsonResponse(200, [])
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    await expect(client.connections()).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces an EosNetApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(500, { error: "internal" }));
    const client = makeClient(fetch);
    const caught = await client.status({ endpoint: "127.0.0.1:9876" }).catch((err: unknown) => err);
    expect(caught instanceof EosNetApiError).toBe(true);
    const apiError = caught as EosNetApiError;
    expect(apiError.status).toBe(500);
    expect((apiError.body as { error: string }).error).toBe("internal");
  });

  test("aborts requests that exceed the configured timeout", async () => {
    const hangingImpl = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const hanging = hangingImpl as unknown as typeof globalThis.fetch;
    const client = new EosNetClient({
      baseUrl: "http://eos.local",
      fetch: hanging,
      maxRetries: 0,
      timeoutMs: 5,
    });
    await expect(client.connections()).rejects.toThrow("aborted");
  });
});

describe("buildUrl", () => {
  test("joins the base URL with the API path", () => {
    expect(buildUrl("http://eos.local", "/net/status")).toBe("http://eos.local/net/status");
  });

  test("keeps a base path prefix and normalises trailing slashes", () => {
    expect(buildUrl("http://localhost:8080/v1/", "/net/connect")).toBe("http://localhost:8080/v1/net/connect");
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/net/status")).toThrow();
  });

  test("rejects relative API paths", () => {
    expect(() => buildUrl("http://eos.local", "net/status")).toThrow();
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema, description and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("connect handler reaches the SDK client with validated arguments", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, "already connected"));
    const client = makeClient(fetch);
    await expect(callMcpTool("connect", { endpoint: "127.0.0.1:9876" }, client)).resolves.toBe("already connected");
    expect(calls[0]?.url).toBe("http://eos.local/net/connect");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ endpoint: "127.0.0.1:9876" });
  });

  test("connections handler accepts an omitted body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, [{ peer: "127.0.0.1:9876", syncing: true }]));
    const client = makeClient(fetch);
    const result = (await callMcpTool("connections", {}, client)) as PeerConnectionStatus[];
    expect(result[0]?.peer).toBe("127.0.0.1:9876");
    expect(calls[0]?.url).toBe("http://eos.local/net/connections");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("status");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ endpoint: "" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ endpoint: "127.0.0.1:9876", extra: 1 }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ endpoint: "127.0.0.1:9876" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(ep.method).toBe("POST");
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-eos.local-1.0.0-openapi", "test"))).toBe(true);
  });
});
