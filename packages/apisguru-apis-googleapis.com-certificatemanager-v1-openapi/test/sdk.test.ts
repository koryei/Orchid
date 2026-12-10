import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CertificateManagerClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Operation,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const PARENT = "projects/demo/locations/global";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(18);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toContain("GET /v1/{parent}/certificateMaps");
    expect(keys).toContain("POST /v1/{name}:cancel");
    expect(keys).toContain("DELETE /v1/{name}");
    expect(new Set(keys).size).toBe(18);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("CertificateManagerClient", () => {
  test("listCertificateMaps hits the collection path with paging params", async () => {
    const payload = { certificateMaps: [{ name: `${PARENT}/certificateMaps/m1` }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new CertificateManagerClient({ fetch });
    const result = await client.listCertificateMaps(PARENT, { pageSize: 10, filter: "name:m1" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://certificatemanager.googleapis.com");
    expect(url.pathname).toBe("/v1/projects/demo/locations/global/certificateMaps");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("filter")).toBe("name:m1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createCertificate sends a JSON body and query id", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op-1" }));
    const client = createClient({ fetch, accessToken: "token-abc" });
    const op = await client.createCertificate(
      PARENT,
      { name: `${PARENT}/certificates/c1`, description: "demo" },
      { certificateId: "c1" }
    );
    expect(op.name).toBe("operations/op-1");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe("/v1/projects/demo/locations/global/certificates");
    expect(url.searchParams.get("certificateId")).toBe("c1");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: `${PARENT}/certificates/c1`,
      description: "demo",
    });
  });

  test("cancelOperation posts to the :cancel verb and honours the api key", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CertificateManagerClient({ fetch, apiKey: "api-key" });
    const empty = await client.cancelOperation(`${PARENT}/operations/op-1`, {});
    expect(empty).toEqual({});
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe("/v1/projects/demo/locations/global/operations/op-1:cancel");
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({});
  });

  test("getTrustConfig returns the decoded resource", async () => {
    const trustConfig = {
      name: `${PARENT}/trustConfigs/t1`,
      trustStores: [{ trustAnchors: [{ pemCertificate: "PEM" }] }],
    };
    const { fetch, calls } = mockFetch(() => json(trustConfig));
    const client = new CertificateManagerClient({ fetch });
    const result = await client.getTrustConfig(`${PARENT}/trustConfigs/t1`);
    expect(result).toEqual(trustConfig);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/demo/locations/global/trustConfigs/t1");
  });

  test("deleteTrustConfig forwards the etag query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ done: true }));
    const client = new CertificateManagerClient({ fetch });
    const op: Operation = await client.deleteTrustConfig(`${PARENT}/trustConfigs/t1`, { etag: "abc" });
    expect(op.done).toBe(true);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.searchParams.get("etag")).toBe("abc");
  });

  test("patchTrustConfig sends the update mask and body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op-2" }));
    const client = new CertificateManagerClient({ fetch });
    await client.patchTrustConfig(
      `${PARENT}/trustConfigs/t1`,
      { description: "updated" },
      { updateMask: "description" }
    );
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("updateMask")).toBe("description");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ description: "updated" });
  });

  test("listLocations and listOperations use the {name} path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ locations: [], operations: [] }));
    const client = new CertificateManagerClient({ fetch });
    await client.listLocations("projects/demo", { pageSize: 5 });
    await client.listOperations("projects/demo", { filter: "done=true" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/demo/locations");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v1/projects/demo/operations");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("filter")).toBe("done=true");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ locations: [] })
    );
    const client = new CertificateManagerClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listLocations("projects/demo")).resolves.toEqual({ locations: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new CertificateManagerClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listTrustConfigs(PARENT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "denied" }, 403));
    const client = new CertificateManagerClient({ fetch, maxRetries: 3 });
    await expect(client.listCertificates(PARENT)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new CertificateManagerClient({ fetch, maxRetries: 0 });
    await expect(client.listDnsAuthorizations(PARENT)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new CertificateManagerClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listCertificateMaps(PARENT, {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("blocks path traversal and unsupported protocols", () => {
    const client = new CertificateManagerClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/projects")).toThrow("Unsupported protocol");
    const safe = new CertificateManagerClient();
    expect(() => safe.getTrustConfig("projects/../secrets")).toThrow("traversal blocked");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new CertificateManagerClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.listLocations("projects/demo")).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("trust_configs_list handler executes the SDK call", async () => {
    const payload = { trustConfigs: [{ name: `${PARENT}/trustConfigs/t1` }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new CertificateManagerClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "trust_configs_list");
    if (!tool) {
      throw new Error("trust_configs_list tool missing");
    }
    const result = await tool.handler({ parent: PARENT, pageSize: 1 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("1");
  });

  test("certificates_create validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 403));
    const server = createMcpServer(new CertificateManagerClient({ fetch }));
    const invalid = await server.callTool("certificates_create", { parent: PARENT });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("certificates_create", {
      parent: PARENT,
      certificate: { description: "demo" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("certificate_maps_create posts the map body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op-3" }));
    const server = createMcpServer(new CertificateManagerClient({ fetch }));
    const result = await server.callTool("certificate_maps_create", {
      parent: PARENT,
      certificateMapId: "map-1",
      certificateMap: { description: "map" },
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("certificateMapId")).toBe("map-1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ description: "map" });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new CertificateManagerClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
