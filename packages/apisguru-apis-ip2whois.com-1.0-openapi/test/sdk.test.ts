import { describe, expect, test } from "bun:test";
import {
  ApiError,
  Ip2WhoisClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const sampleRecord = {
  response: "success",
  domain: "example.com",
  domain_id: "2336799_DOMAIN_COM-VRSN",
  status: "clientTransferProhibited",
  create_date: "1995-08-14T04:00:00Z",
  update_date: "2023-08-14T07:01:34Z",
  expire_date: "2024-08-13T04:00:00Z",
  domain_age: 29,
  whois_server: "whois.iana.org",
  registrar_iana_id: "376",
  registrar_name: "RESERVED-Internet Assigned Numbers Authority",
  registrant_name: "",
  registrant_country: "US",
  name_servers: ["a.iana-servers.net", "b.iana-servers.net"],
  error_code: 0,
  error_message: "",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(["GET /"]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("lookupDomain");
  });
});

describe("Ip2WhoisClient", () => {
  test("lookup hits the root path with domain, key and format", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleRecord));
    const client = new Ip2WhoisClient({ fetch });
    const result = await client.lookup({
      domain: "Example.COM",
      key: "secret-key",
      format: "json",
    });
    expect(result.record?.domain).toBe("example.com");
    expect(result.record?.registrar_name).toBe("RESERVED-Internet Assigned Numbers Authority");
    expect(result.isError).toBe(false);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.ip2whois.com");
    expect(url.pathname).toBe("/v2/");
    expect(url.searchParams.get("domain")).toBe("example.com");
    expect(url.searchParams.get("key")).toBe("secret-key");
    expect(url.searchParams.get("format")).toBe("json");
    expect(calls[0]?.method).toBe("GET");
  });

  test("lookup omits the optional format and keeps xml bodies raw", async () => {
    const xml = "<whois><domain>example.com</domain></whois>";
    const { fetch, calls } = mockFetch(() => new Response(xml, { status: 200 }));
    const client = createClient({ fetch });
    const result = await client.lookup({ domain: "example.com", key: "k", format: "xml" });
    expect(result.raw).toBe(xml);
    expect(result.record).toBeNull();
    expect(new URL(calls[0]?.url ?? "").searchParams.has("format")).toBe(true);

    const plain = mockFetch(() => json(sampleRecord));
    await createClient({ fetch: plain.fetch }).lookup({ domain: "example.com", key: "k" });
    expect(new URL(plain.calls[0]?.url ?? "").searchParams.has("format")).toBe(false);
  });

  test("lookup flags API level error payloads", async () => {
    const { fetch } = mockFetch(() => json({ error_code: 10001, error_message: "Invalid domain" }));
    const client = new Ip2WhoisClient({ fetch });
    const result = await client.lookup({ domain: "example.com", key: "k" });
    expect(result.isError).toBe(true);
    expect(result.record?.error_message).toBe("Invalid domain");
  });

  test("rejects invalid domains, empty keys and unsupported formats", async () => {
    const client = new Ip2WhoisClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.lookup({ domain: "no-dot", key: "k" })).rejects.toThrow("Invalid domain");
    await expect(client.lookup({ domain: "a/b.com", key: "k" })).rejects.toThrow("Invalid domain");
    await expect(client.lookup({ domain: "example.com", key: "  " })).rejects.toThrow(
      "API key must not be empty"
    );
    await expect(
      client.lookup({ domain: "example.com", key: "k", format: "yaml" as "json" })
    ).rejects.toThrow("Unsupported format");
  });

  test("rejects CRLF injection in query values and header values", async () => {
    const client = new Ip2WhoisClient({
      fetch: mockFetch(() => json(sampleRecord)).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.lookup({ domain: "example.com", key: "k\r\nX: 1" })).rejects.toThrow(
      "Invalid control character"
    );
    await expect(client.lookup({ domain: "example.com", key: "k" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects unsupported protocols and normalizes the base path", () => {
    expect(() => new Ip2WhoisClient({ baseUrl: "ftp://example.test" }).buildUrl("/")).toThrow(
      "Unsupported protocol"
    );
    const client = new Ip2WhoisClient({ baseUrl: "https://example.test/v2/" });
    expect(client.buildUrl("/").toString()).toBe("https://example.test/v2/");
    expect(client.buildUrl("/", {}, { domain: "example.com", empty: "" }).toString()).toBe(
      "https://example.test/v2/?domain=example.com"
    );
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error_message: "slow down" }, 429, { "Retry-After": "0" }) : json(sampleRecord)
    );
    const client = new Ip2WhoisClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.lookup({ domain: "example.com", key: "k" });
    expect(result.record?.domain).toBe("example.com");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error_message: "down" }, 503));
    const client = new Ip2WhoisClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.lookup({ domain: "example.com", key: "k" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toContain("down");
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error_message: "unauthorized" }, 401));
    const client = new Ip2WhoisClient({ fetch, maxRetries: 3 });
    await expect(client.lookup({ domain: "example.com", key: "bad" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new Ip2WhoisClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(
      client.lookup({ domain: "example.com", key: "k" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("lookup_domain handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleRecord));
    const tools = createMcpTools(new Ip2WhoisClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "lookup_domain");
    if (!tool) {
      throw new Error("lookup_domain tool missing");
    }
    const result = await tool.handler({ domain: "example.com", key: "k", format: "json" });
    expect(result.isError).toBeUndefined();
    const payload = JSON.parse(result.content[0]?.text ?? "{}");
    expect(payload.record.domain).toBe("example.com");
    expect(payload.isError).toBe(false);
    expect(calls).toHaveLength(1);
  });

  test("validates input before any HTTP call", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleRecord));
    const server = createMcpServer(new Ip2WhoisClient({ fetch }));
    const invalid = await server.callTool("lookup_domain", { domain: "not a domain", key: "k" });
    expect(invalid.isError).toBe(true);
    const missingKey = await server.callTool("lookup_domain", { domain: "example.com" });
    expect(missingKey.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("reports HTTP failures and API error payloads as tool errors", async () => {
    const failing = mockFetch(() => json({ error_message: "nope" }, 401));
    const failingServer = createMcpServer(new Ip2WhoisClient({ fetch: failing.fetch, maxRetries: 0 }));
    const failure = await failingServer.callTool("lookup_domain", {
      domain: "example.com",
      key: "bad",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);

    const softFail = mockFetch(() => json({ error_code: 10001, error_message: "Invalid domain" }));
    const softServer = createMcpServer(new Ip2WhoisClient({ fetch: softFail.fetch }));
    const soft = await softServer.callTool("lookup_domain", { domain: "example.com", key: "k" });
    expect(soft.isError).toBe(true);
    expect(JSON.parse(soft.content[0]?.text ?? "{}").record.error_code).toBe(10001);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new Ip2WhoisClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.listTools()[0]?.name).toBe("lookup_domain");
    expect(server.name).toBe("apisguru-apis-ip2whois.com-1.0-openapi");
    expect(server.version).toBe("1.0");
  });
});
