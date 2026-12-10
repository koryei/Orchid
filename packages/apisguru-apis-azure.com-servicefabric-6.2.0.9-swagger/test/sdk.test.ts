import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import {
  SDK_ENDPOINTS,
  SDK_ENDPOINT_BY_OPERATION_ID,
  ServiceFabricClient,
  ServiceFabricApiError,
  buildUrl,
} from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool, pathParamNames, toolName } from "../src/mcp";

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
): ServiceFabricClient {
  return new ServiceFabricClient({
    baseUrl: "http://sf.local:19080",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("ServiceFabricClient", () => {
  test("invoke issues a GET with the default api-version on the cluster health path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { AggregatedHealthState: "Ok" }));
    const client = makeClient(fetch);
    const health = await client.invoke<{ AggregatedHealthState: string }>("GetClusterHealth");
    expect(health.AggregatedHealthState).toBe("Ok");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("http://sf.local:19080/$/GetClusterHealth?api-version=6.2");
  });

  test("invoke interpolates every path parameter of a nested template", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { Id: "part-1" }));
    const client = makeClient(fetch);
    await client.invoke("GetReplicaInfo", {
      pathParams: { partitionId: "part-1", replicaId: "rep-7" },
    });
    expect(calls[0]?.url).toBe("http://sf.local:19080/Partitions/part-1/$/GetReplicas/rep-7?api-version=6.2");
  });

  test("invoke sends a JSON body for a POST operation", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { Code: "Ok" }));
    const client = makeClient(fetch);
    await client.invoke("CreateApplication", { body: { Name: "fabric:/App", TypeName: "AppType" } });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ Name: "fabric:/App", TypeName: "AppType" });
  });

  test("invoke forwards query parameters and an api-version override", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await client.invoke("GetClusterManifest", { query: { Timeout: 30 }, apiVersion: "6.2-preview" });
    expect(calls[0]?.url).toBe("http://sf.local:19080/$/GetClusterManifest?api-version=6.2-preview&Timeout=30");
  });

  test("invoke tolerates an empty 200 response body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.invoke("DeleteName", { pathParams: { nameId: "n1" } })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("invoke rejects an unknown operation id", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(client.invoke("NotARealOperation")).rejects.toThrow("Unknown operation: NotARealOperation");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, { ok: true })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.invoke<{ ok: boolean }>("GetChaos");
    expect(result.ok).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 response", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(429, { message: "slow down" }, { "Retry-After": "0" }) : jsonResponse(200, { ok: true })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const result = await client.invoke<{ ok: boolean }>("GetNodeInfoList");
    expect(result.ok).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a ServiceFabricApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { Error: { Code: "FABRIC_E_SERVICE_DOES_NOT_EXIST", Message: "gone" } })
    );
    const client = makeClient(fetch);
    const err = await client.invoke("GetPartitionInfo", { pathParams: { partitionId: "p1" } }).catch((e: unknown) => e);
    expect(err instanceof ServiceFabricApiError).toBe(true);
    const apiError = err as ServiceFabricApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { Error: { Code: string } }).Error.Code).toBe("FABRIC_E_SERVICE_DOES_NOT_EXIST");
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = new ServiceFabricClient({
      baseUrl: "http://sf.local:19080",
      fetch: hangingFetch,
      maxRetries: 0,
      timeoutMs: 5,
    });
    await expect(client.invoke("GetChaos")).rejects.toThrow("aborted");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl("http://sf.local:19080", "/Nodes/{nodeName}", { nodeName: "_nt0_0" }, { "api-version": "6.2" });
    expect(url).toBe("http://sf.local:19080/Nodes/_nt0_0?api-version=6.2");
  });

  test("drops undefined query values", () => {
    const url = buildUrl("http://sf.local:19080", "/Nodes", undefined, { limit: 10, cursor: undefined });
    expect(url).toBe("http://sf.local:19080/Nodes?limit=10");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("http://sf.local:19080", "/Nodes/{nodeName}", { nodeName: "../admin" })).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("http://sf.local:19080", "/Nodes/{nodeName}")).toThrow("Missing required path parameter");
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/Nodes")).toThrow("Unsupported protocol");
  });

  test("does not allow CRLF injection through query values", () => {
    const url = buildUrl("http://sf.local:19080", "/Nodes", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema, handler and description", () => {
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

  test("tool names are unique snake_case identifiers", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) {
      expect(/^[a-z0-9_]+$/.test(name)).toBe(true);
    }
    expect(MCP_TOOLS_BY_NAME.get("get_cluster_health")?.path).toBe("/$/GetClusterHealth");
  });

  test("get_cluster_health handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { AggregatedHealthState: "Ok" }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_cluster_health", {}, client);
    expect(result).toEqual({ AggregatedHealthState: "Ok" });
    expect(calls[0]?.url).toBe("http://sf.local:19080/$/GetClusterHealth?api-version=6.2");
  });

  test("get_replica_info handler validates path params and forwards them", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { Id: "rep-7" }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_replica_info", { pathParams: { partitionId: "p1", replicaId: "rep-7" } }, client);
    expect(result).toEqual({ Id: "rep-7" });
    expect(calls[0]?.url).toBe("http://sf.local:19080/Partitions/p1/$/GetReplicas/rep-7?api-version=6.2");
  });

  test("create_application handler forwards the JSON body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, {}));
    const client = makeClient(fetch);
    await callMcpTool("create_application", { body: { Name: "fabric:/App" } }, client);
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ Name: "fabric:/App" });
  });

  test("rejects arguments that violate the strict input schema", async () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_replica_info");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ pathParams: { partitionId: "p1" } }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ pathParams: { partitionId: "p1", replicaId: "r1" }, extra: 1 }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ pathParams: { partitionId: "p1", replicaId: "r1" } }).success).toBe(true);
  });

  test("parameterless tools accept only an empty object", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_chaos");
    expect(tool?.inputSchema.safeParse({}).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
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
      expect(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]).toContain(ep.method);
      expect(SDK_ENDPOINT_BY_OPERATION_ID.get(ep.operationId)?.path).toBe(ep.path);
    }
  });

  test("path parameter extraction and tool naming helpers behave deterministically", () => {
    expect(pathParamNames("/Nodes/{nodeName}/$/GetPartitions/{partitionId}")).toEqual(["nodeName", "partitionId"]);
    expect(pathParamNames("/Nodes")).toEqual([]);
    expect(toolName("GetClusterHealthUsingPolicy")).toBe("get_cluster_health_using_policy");
    expect(toolName("ProvisionFabric")).toBe("provision_fabric");
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-azure.com-servicefabric-6.2.0.9-swagger", "test"))).toBe(true);
  });
});
