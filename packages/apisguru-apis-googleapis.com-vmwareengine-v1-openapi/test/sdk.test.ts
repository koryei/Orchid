import { describe, expect, test } from "bun:test";
import { VmwareEngineApiError, VmwareEngineClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

const PARENT = "projects/demo/locations/us-central1-a";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/** Stateful mock HTTP transport recording every call and replaying scripted responses. */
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
  extra: { maxRetries?: number; baseDelayMs?: number; apiKey?: string } = {}
): VmwareEngineClient {
  return new VmwareEngineClient({
    baseUrl: "https://vmwareengine.googleapis.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
    apiKey: extra.apiKey,
  });
}

describe("VmwareEngineClient", () => {
  test("listPrivateClouds issues a bearer-authenticated GET with paging query", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { privateClouds: [{ name: `${PARENT}/privateClouds/pc1` }] }));
    const client = makeClient(fetch);
    const res = await client.listPrivateClouds(PARENT, { pageSize: 5, pageToken: "tok" });
    expect(res.privateClouds?.[0]?.name).toBe(`${PARENT}/privateClouds/pc1`);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://vmwareengine.googleapis.com/v1/projects/demo/locations/us-central1-a/privateClouds?pageSize=5&pageToken=tok"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("createCluster sends a JSON body plus create query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op-1", done: false }));
    const client = makeClient(fetch);
    const op = await client.createCluster(
      `${PARENT}/privateClouds/pc1`,
      { nodeTypeConfigs: { "standard-72": { nodeCount: 3 } } },
      { clusterId: "cluster-a", requestId: "11111111-2222-3333-4444-555555555555" }
    );
    expect(op.name).toBe("operations/op-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ nodeTypeConfigs: { "standard-72": { nodeCount: 3 } } });
    expect(calls[0]?.url).toContain("clusterId=cluster-a");
    expect(calls[0]?.url).toContain("requestId=11111111-2222-3333-4444-555555555555");
  });

  test("custom-method paths interpolate the resource and keep the verb suffix", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { username: "CloudOwner@gve.local", password: "p" }));
    const client = makeClient(fetch);
    const creds = await client.showVcenterCredentials(`${PARENT}/privateClouds/pc1`, { username: "CloudOwner@gve.local" });
    expect(creds.username).toBe("CloudOwner@gve.local");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://vmwareengine.googleapis.com/v1/projects/demo/locations/us-central1-a/privateClouds/pc1:showVcenterCredentials?username=CloudOwner%40gve.local"
    );
  });

  test("deleteVmwareEngineNetwork tolerates an empty response body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.deleteVmwareEngineNetwork(`${PARENT}/vmwareEngineNetworks/n1`)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { message: "unavailable" } }) : jsonResponse(200, { locations: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const res = await client.listLocations("projects/demo");
    expect(res.locations).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a VmwareEngineApiError carrying status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: 404, message: "Private cloud not found", status: "NOT_FOUND" } })
    );
    const client = makeClient(fetch);
    const err = await client.listPrivateClouds(PARENT).catch((e: unknown) => e);
    expect(err instanceof VmwareEngineApiError).toBe(true);
    const apiError = err as VmwareEngineApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Private cloud not found");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new VmwareEngineClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.showNsxCredentials(`${PARENT}/privateClouds/pc1`);
    await client.showNsxCredentials(`${PARENT}/privateClouds/pc1`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("appends the configured API key when no explicit key is supplied", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch, { apiKey: "api-key-1" });
    await client.listNodeTypes(PARENT);
    expect(calls[0]?.url).toContain("key=api-key-1");
  });
});

describe("buildUrl", () => {
  test("encodes each resource-name segment and appends query values", () => {
    const url = buildUrl(
      "https://vmwareengine.googleapis.com",
      "/v1/{parent}/clusters",
      { parent: "projects/my project/locations/us-central1-a" },
      { pageSize: 10, pageToken: undefined }
    );
    expect(url).toBe("https://vmwareengine.googleapis.com/v1/projects/my%20project/locations/us-central1-a/clusters?pageSize=10");
  });

  test("rejects path traversal segments", () => {
    expect(() => buildUrl("https://vmwareengine.googleapis.com", "/v1/{name}", { name: "projects/../../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/{name}", { name: "x" })).toThrow();
  });

  test("rejects CRLF injection through path parameters", () => {
    expect(() => buildUrl("https://vmwareengine.googleapis.com", "/v1/{name}", { name: "a\r\nX-Injected: 1" })).toThrow();
  });

  test("missing path parameters are rejected", () => {
    expect(() => buildUrl("https://vmwareengine.googleapis.com", "/v1/{parent}/nodes")).toThrow("Missing required path parameter");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with a strict schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`).sort();
    const mcpKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
  });

  test("clusters_list handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { clusters: [{ name: "c1" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("clusters_list", { parent: PARENT }, client);
    expect(result).toEqual({ clusters: [{ name: "c1" }] });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`https://vmwareengine.googleapis.com/v1/${PARENT}/clusters`);
  });

  test("private_clouds_create handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op-2" }));
    const client = makeClient(fetch);
    const body = { networkConfig: { managementCidr: "192.168.0.0/24" }, type: "STANDARD" };
    const result = await callMcpTool("private_clouds_create", { parent: PARENT, body, privateCloudId: "pc1" }, client);
    expect(result).toEqual({ name: "operations/op-2" });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
    expect(calls[0]?.url).toContain("privateCloudId=pc1");
  });

  test("iam_policy_get handler forwards the requested policy version query", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { version: 3, bindings: [] }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "iam_policy_get",
      { resource: `${PARENT}/privateClouds/pc1`, "options.requestedPolicyVersion": 3 },
      client
    );
    expect(result).toEqual({ version: 3, bindings: [] });
    expect(calls[0]?.url).toContain("options.requestedPolicyVersion=3");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("clusters_list");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: PARENT, unexpected: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: PARENT }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });

  test("network_peerings_create handler requires the peer network type enum", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op-3" }));
    const client = makeClient(fetch);
    const body = {
      peerNetwork: "projects/p/global/networks/vpc",
      peerNetworkType: "STANDARD",
      vmwareEngineNetwork: `${PARENT}/vmwareEngineNetworks/n1`,
    };
    await callMcpTool("network_peerings_create", { parent: "projects/p/locations/global", body }, client);
    expect(calls[0]?.method).toBe("POST");
    const bad = MCP_TOOLS_BY_NAME.get("network_peerings_create");
    expect(bad?.inputSchema.safeParse({ parent: "projects/p/locations/global", body: { ...body, peerNetworkType: "NOPE" } }).success).toBe(
      false
    );
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.length).toBe(43);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/v1/")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });
});
