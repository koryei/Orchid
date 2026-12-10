import { describe, expect, test } from "bun:test";
import {
  AttestationClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type TeeKind,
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

const TENANT = "https://mytenant.attest.azure.net";
const TEE: TeeKind = "SgxEnclave";
const JWS = "eyJhbGciOiJSUzI1NiJ9.eyJwb2xpY3kiOiJ2ZXJzaW9uIDEuMDsifQ.signature";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /.well-known/openid-configuration",
      "GET /certs",
      "GET /operations/policy/current",
      "POST /operations/policy/current",
      "PUT /operations/policy/current",
      "POST /operations/policy/updatepolicy",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("AttestationClient", () => {
  test("getMetadataConfiguration targets the tenant host and decodes JSON", async () => {
    const payload = { issuer: TENANT, jwks_uri: `${TENANT}/certs` };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new AttestationClient({ baseUrl: TENANT, fetch, token: "secret-token" });
    await expect(client.getMetadataConfiguration()).resolves.toEqual(payload);

    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe(TENANT);
    expect(url.pathname).toBe("/.well-known/openid-configuration");
    expect(url.searchParams.get("api-version")).toBe("2018-09-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getCertificates returns the raw key document", async () => {
    const payload = { keys: [{ kid: "key-1", kty: "RSA" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ baseUrl: TENANT, fetch });
    await expect(client.getCertificates()).resolves.toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/certs");
  });

  test("getPolicy forwards the tee query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ policy: "version 1.0;" }));
    const client = new AttestationClient({ baseUrl: TENANT, fetch });
    await expect(client.getPolicy({ tee: TEE })).resolves.toEqual({ policy: "version 1.0;" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/operations/policy/current");
    expect(url.searchParams.get("tee")).toBe("SgxEnclave");
    expect(url.searchParams.get("api-version")).toBe("2018-09-01-preview");
  });

  test("resetPolicy posts the JWS as text/plain and returns the JWT payload", async () => {
    const { fetch, calls } = mockFetch(() => json("signed-jwt"));
    const client = new AttestationClient({ baseUrl: TENANT, fetch });
    await expect(client.resetPolicy({ tee: TEE }, JWS)).resolves.toBe("signed-jwt");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("text/plain");
    expect(calls[0]?.body).toBe(JWS);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("tee")).toBe("SgxEnclave");
  });

  test("setPolicy resolves on 200 with no body and prepareToSetPolicy reads plain text", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? new Response(null, { status: 200 })
        : new Response("prepared-jwt", { status: 200, headers: { "Content-Type": "text/plain" } })
    );
    const client = createClient({ baseUrl: TENANT, fetch });
    await expect(client.setPolicy({ tee: TEE }, JWS)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    await expect(client.prepareToSetPolicy({ tee: TEE }, JWS)).resolves.toBe("prepared-jwt");
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/operations/policy/updatepolicy");
    expect(calls[1]?.headers.get("Accept")).toBe("text/plain");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ policy: "p" })
    );
    const client = new AttestationClient({ baseUrl: TENANT, fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getPolicy({ tee: TEE })).resolves.toEqual({ policy: "p" });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ error: { code: "503" } }, 503));
    const failing = new AttestationClient({ baseUrl: TENANT, fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.getCertificates().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503" } });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, CRLF header injection and cross-origin base URLs", async () => {
    const client = new AttestationClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/operations/../secrets")).toThrow("Path traversal segment rejected");
    expect(() => client.buildUrl("/certs", { tee: "a\r\nHost: evil" })).toThrow("Invalid CRLF sequence");
    expect(() => new AttestationClient({ baseUrl: "ftp://example.test" }).buildUrl("/certs")).toThrow(
      "Unsupported protocol"
    );
    await expect(
      new AttestationClient({
        baseUrl: TENANT,
        fetch: mockFetch(() => new Response(null, { status: 500 })).fetch,
        maxRetries: 0,
      }).getCertificates()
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

  test("metadata_configuration_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ issuer: TENANT }));
    const tools = createMcpTools(new AttestationClient({ baseUrl: TENANT, fetch }));
    const tool = tools.find((entry) => entry.name === "metadata_configuration_get");
    if (!tool) {
      throw new Error("metadata_configuration_get tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"issuer\":\"https://mytenant.attest.azure.net\"}");
  });

  test("policy_get validates the tee enum and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json("unauthorized", 401));
    const server = createMcpServer(new AttestationClient({ baseUrl: TENANT, fetch }));
    const invalid = await server.callTool("policy_get", { tee: "NotATee" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("policy_get", { tee: TEE });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("policy_set tool forwards the parsed JWS and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new AttestationClient({ baseUrl: TENANT, fetch }));
    const result = await server.callTool("policy_set", { tee: TEE, jws: JWS });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe(JWS);
    expect(calls[0]?.headers.get("Content-Type")).toBe("text/plain");

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
