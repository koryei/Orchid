import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ImdsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const IMDS = "http://169.254.169.254/metadata";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /attested/document",
      "GET /identity/info",
      "GET /identity/oauth2/token",
      "GET /instance",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ImdsClient", () => {
  test("getInstanceMetadata targets /instance with the Metadata header", async () => {
    const payload = { compute: { location: "westus", name: "examplevmname" } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ImdsClient({ baseUrl: IMDS, fetch });
    await expect(client.getInstanceMetadata()).resolves.toEqual(payload);

    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("http://169.254.169.254");
    expect(url.pathname).toBe("/metadata/instance");
    expect(url.searchParams.get("api-version")).toBe("2019-11-01");
    expect(call?.headers.get("Metadata")).toBe("true");
    expect(call?.headers.get("Accept")).toBe("application/json");
  });

  test("getAttestedDocument forwards the nonce query parameter", async () => {
    const payload = { encoding: "pkcs7", signature: "signed" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ baseUrl: IMDS, fetch });
    await expect(client.getAttestedDocument({ nonce: "abcde12345" })).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/metadata/attested/document");
    expect(url.searchParams.get("nonce")).toBe("abcde12345");
  });

  test("getIdentityInfo reads the tenant id document", async () => {
    const payload = { tenantId: "abd8daee-d393-4239-9377-883adda3d40f" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ImdsClient({ baseUrl: IMDS, fetch });
    await expect(client.getIdentityInfo()).resolves.toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/metadata/identity/info");
  });

  test("getIdentityToken encodes resource and optional identity selectors", async () => {
    const payload = { access_token: "dummytoken", expires_in: "3599", token_type: "Bearer" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ImdsClient({ baseUrl: IMDS, fetch });
    await expect(
      client.getIdentityToken({
        resource: "https://vault.azure.net",
        client_id: "client-1",
        bypass_cache: "true",
      })
    ).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/metadata/identity/oauth2/token");
    expect(url.searchParams.get("resource")).toBe("https://vault.azure.net");
    expect(url.searchParams.get("client_id")).toBe("client-1");
    expect(url.searchParams.get("bypass_cache")).toBe("true");
    expect(url.searchParams.get("object_id")).toBeNull();
    expect(url.searchParams.get("api-version")).toBe("2019-11-01");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ compute: {} })
    );
    const client = new ImdsClient({ baseUrl: IMDS, fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getInstanceMetadata()).resolves.toEqual({ compute: {} });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ error: "service unavailable" }, 503));
    const failing = new ImdsClient({ baseUrl: IMDS, fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.getIdentityInfo().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "service unavailable" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, CRLF injection and unsupported base URL protocols", async () => {
    const client = new ImdsClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/instance/../secrets")).toThrow("Path traversal segment rejected");
    expect(() => client.buildUrl("/instance", { nonce: "a\r\nHost: evil" })).toThrow("Invalid CRLF sequence");
    expect(() => new ImdsClient({ baseUrl: "ftp://169.254.169.254/metadata" }).buildUrl("/instance")).toThrow(
      "Unsupported protocol"
    );
    await expect(
      new ImdsClient({
        baseUrl: IMDS,
        fetch: mockFetch(() => new Response(null, { status: 500 })).fetch,
        maxRetries: 0,
      }).getInstanceMetadata()
    ).rejects.toThrow("HTTP 500");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("instances_get_metadata handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ compute: { name: "examplevmname" } }));
    const tools = createMcpTools(new ImdsClient({ baseUrl: IMDS, fetch }));
    const tool = tools.find((entry) => entry.name === "instances_get_metadata");
    if (!tool) {
      throw new Error("instances_get_metadata tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"compute\":{\"name\":\"examplevmname\"}}");
  });

  test("identity_get_token validates its schema and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "unauthorized_client" }, 401));
    const server = createMcpServer(new ImdsClient({ baseUrl: IMDS, fetch }));
    const invalid = await server.callTool("identity_get_token", { bypass_cache: "false" });
    expect(invalid.isError).toBe(true);
    const missingResource = await server.callTool("identity_get_token", {});
    expect(missingResource.isError).toBe(true);
    const failure = await server.callTool("identity_get_token", { resource: "https://vault.azure.net" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("attested_get_document forwards the nonce and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ encoding: "pkcs7" }));
    const server = createMcpServer(new ImdsClient({ baseUrl: IMDS, fetch }));
    const result = await server.callTool("attested_get_document", { nonce: "abcde12345" });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("nonce")).toBe("abcde12345");

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
