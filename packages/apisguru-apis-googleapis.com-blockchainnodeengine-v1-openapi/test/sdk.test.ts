import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import {
  BlockchainNodeEngineClient,
  BlockchainNodeEngineError,
  SDK_ENDPOINTS,
  buildUrl,
  encodePathValue,
} from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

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
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): BlockchainNodeEngineClient {
  return new BlockchainNodeEngineClient({
    baseUrl: "https://blockchainnodeengine.googleapis.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const ROOT = "https://blockchainnodeengine.googleapis.com";
const NODE_NAME = "projects/p1/locations/us-central1/blockchainNodes/node-1";
const OP_NAME = "projects/p1/locations/us-central1/operations/op-1";

describe("BlockchainNodeEngineClient", () => {
  test("getOperation issues a bearer-authenticated GET on the operation resource", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: OP_NAME, done: true }));
    const client = makeClient(fetch);
    const op = await client.getOperation(OP_NAME);
    expect(op.name).toBe(OP_NAME);
    expect(op.done).toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`${ROOT}/v1/${OP_NAME}`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("listLocations serializes query parameters to their wire names", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { locations: [{ locationId: "us-central1" }] }));
    const client = makeClient(fetch);
    const res = await client.listLocations("projects/p1", {
      filter: "displayName=tokyo",
      pageSize: 25,
      prettyPrint: true,
      dollarXgafv: "2",
    });
    expect(res.locations?.[0]?.locationId).toBe("us-central1");
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1/projects/p1/locations");
    expect(url.searchParams.get("filter")).toBe("displayName=tokyo");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
  });

  test("createBlockchainNode posts a JSON body with the required node id", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: OP_NAME }));
    const client = makeClient(fetch);
    const body = {
      blockchainType: "ETHEREUM" as const,
      ethereumDetails: { network: "TESTNET_SEPOLIA" as const, nodeType: "FULL" as const },
    };
    const op = await client.createBlockchainNode("projects/p1/locations/us-central1", body, {
      blockchainNodeId: "node-1",
    });
    expect(op.name).toBe(OP_NAME);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      `${ROOT}/v1/projects/p1/locations/us-central1/blockchainNodes?blockchainNodeId=node-1`
    );
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("updateBlockchainNode patches the node with an update mask", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: OP_NAME }));
    const client = makeClient(fetch);
    await client.updateBlockchainNode(NODE_NAME, { labels: { env: "test" } }, { updateMask: "labels" });
    expect(calls[0]?.method).toBe("PATCH");
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe(`/v1/${NODE_NAME}`);
    expect(url.searchParams.get("updateMask")).toBe("labels");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ labels: { env: "test" } });
  });

  test("cancelOperation posts to the custom verb path and tolerates an empty body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.cancelOperation(OP_NAME)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`${ROOT}/v1/${OP_NAME}:cancel`);
    expect(JSON.parse(String(calls[0]?.body))).toEqual({});
  });

  test("deleteOperation accepts a 204 No Content response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.deleteOperation(OP_NAME, { requestId: "abc" })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(`${ROOT}/v1/${OP_NAME}?requestId=abc`);
  });

  test("listBlockchainNodes returns the paged node list", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { blockchainNodes: [{ name: NODE_NAME }], nextPageToken: "next" })
    );
    const client = makeClient(fetch);
    const res = await client.listBlockchainNodes("projects/p1/locations/us-central1", { pageSize: 10 });
    expect(res.nextPageToken).toBe("next");
    expect(res.blockchainNodes?.[0]?.name).toBe(NODE_NAME);
    expect(calls[0]?.url).toBe(`${ROOT}/v1/projects/p1/locations/us-central1/blockchainNodes?pageSize=10`);
  });

  test("listOperations pages the operations collection", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { operations: [{ name: OP_NAME }] }));
    const client = makeClient(fetch);
    const res = await client.listOperations("projects/p1/locations/us-central1", { pageToken: "tok" });
    expect(res.operations).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${ROOT}/v1/projects/p1/locations/us-central1/operations?pageToken=tok`);
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, { name: OP_NAME })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const op = await client.getOperation(OP_NAME);
    expect(op.name).toBe(OP_NAME);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a BlockchainNodeEngineError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: 404, message: "Operation not found", status: "NOT_FOUND" } })
    );
    const client = makeClient(fetch);
    const err = await client.getOperation(OP_NAME).catch((e: unknown) => e);
    expect(err instanceof BlockchainNodeEngineError).toBe(true);
    const apiError = err as BlockchainNodeEngineError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Operation not found");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new BlockchainNodeEngineClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.getOperation(OP_NAME);
    await client.getOperation(OP_NAME);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("preserves resource-name separators and encodes each segment", () => {
    const url = buildUrl(`${ROOT}`, "/v1/{name}/locations", { name: "projects/p 1/locations/us-central1" }, { pageSize: 5 });
    expect(url).toBe(`${ROOT}/v1/projects/p%201/locations/us-central1/locations?pageSize=5`);
  });

  test("encodes a single opaque value", () => {
    expect(encodePathValue("projects/p1/locations/us-central1")).toBe("projects/p1/locations/us-central1");
    expect(encodePathValue("a b")).toBe("a%20b");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl(ROOT, "/v1/{name}", { name: "../admin" })).toThrow();
    expect(() => buildUrl(ROOT, "/v1/{name}", { name: "projects/../../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/{name}", { name: "x" })).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl(ROOT, "/v1/{name}", {})).toThrow("Missing required path parameter: name");
  });

  test("does not let query values inject CRLF", () => {
    const url = buildUrl(ROOT, "/v1/{name}", { name: OP_NAME }, { filter: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
    expect(url).toContain("X-Injected%3A+1");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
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

  test("get_operation handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: OP_NAME, done: false }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_operation", { name: OP_NAME }, client);
    expect(result).toEqual({ name: OP_NAME, done: false });
    expect(calls[0]?.url).toBe(`${ROOT}/v1/${OP_NAME}`);
  });

  test("create_blockchain_node handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: OP_NAME }));
    const client = makeClient(fetch);
    const body = { blockchainType: "ETHEREUM", ethereumDetails: { nodeType: "ARCHIVE" } };
    const result = await callMcpTool(
      "create_blockchain_node",
      { parent: "projects/p1/locations/us-central1", blockchainNodeId: "node-1", body },
      client
    );
    expect(result).toEqual({ name: OP_NAME });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("cancel_operation handler defaults the request body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await callMcpTool("cancel_operation", { name: OP_NAME }, client);
    expect(calls[0]?.url).toBe(`${ROOT}/v1/${OP_NAME}:cancel`);
    expect(JSON.parse(String(calls[0]?.body))).toEqual({});
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_operation");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: OP_NAME, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: OP_NAME }).success).toBe(true);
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
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });

  test("covers every operation of the Blockchain Node Engine v1 document", () => {
    const keys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    for (const expected of [
      "DELETE /v1/{name}",
      "GET /v1/{name}",
      "PATCH /v1/{name}",
      "GET /v1/{name}/locations",
      "GET /v1/{name}/operations",
      "POST /v1/{name}:cancel",
      "GET /v1/{parent}/blockchainNodes",
      "POST /v1/{parent}/blockchainNodes",
    ]) {
      expect(keys.has(expected)).toBe(true);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(
      here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-blockchainnodeengine-v1-openapi", "test"))
    ).toBe(true);
  });
});
