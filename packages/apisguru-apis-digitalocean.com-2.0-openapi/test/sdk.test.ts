import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  expandPath,
  findEndpoint,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, operationSchema } from "../src/mcp";
import { OPERATIONS } from "../src/operations";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = input instanceof URL ? input : new URL(String(input));
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url, method: init?.method ?? "GET", headers: new Headers(init?.headers), body });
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

describe("endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(290);
    expect(OPERATIONS).toHaveLength(290);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(290);
    expect(keys).toEqual(OPERATIONS.map((entry) => `${entry.method} ${entry.path}`));
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(findEndpoint("get", "/v2/account")?.operationId).toBe("account_get");
    expect(findEndpoint("GET", "/v2/unknown")).toBeUndefined();
  });
});

describe("OrchidClient", () => {
  test("sends the bearer token and decodes the JSON response", async () => {
    const { fetch, calls } = mockFetch(() => json({ account: { uuid: "abc", status: "active" } }));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const result = await client.account_get<{ account: { uuid: string } }>();
    expect(result.account.uuid).toBe("abc");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.toString()).toBe("https://api.digitalocean.com/v2/account");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("expands and encodes path placeholders", async () => {
    const { fetch, calls } = mockFetch(() => json({ droplet: { id: 42 } }));
    const client = createClient({ fetch });
    await client.droplets_get({ path: { droplet_id: 42 } });
    expect(calls[0]?.url.pathname).toBe("/v2/droplets/42");
    expect(expandPath("/v2/domains/{domain_name}", { domain_name: "a b/c" })).toBe("/v2/domains/a%20b%2Fc");
    expect(() => expandPath("/v2/domains/{domain_name}", {})).toThrow("Missing path parameter: domain_name");
  });

  test("serialises query parameters and skips empty values", async () => {
    const { fetch, calls } = mockFetch(() => json({ images: [] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.images_list({ query: { type: "distribution", private: true, page: 2, tag_name: undefined } });
    const url = calls[0]?.url;
    expect(url?.origin).toBe("https://example.test");
    expect(url?.pathname).toBe("/api/v2/images");
    expect(url?.searchParams.get("type")).toBe("distribution");
    expect(url?.searchParams.get("private")).toBe("true");
    expect(url?.searchParams.get("page")).toBe("2");
    expect(url?.searchParams.has("tag_name")).toBe(false);
  });

  test("sends a JSON body with the matching content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ ssh_key: { id: 1 } }, 201));
    const client = new OrchidClient({ fetch });
    await client.sshKeys_create({ body: { name: "laptop", public_key: "ssh-rsa AAAA" } });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "laptop", public_key: "ssh-rsa AAAA" });
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ id: "too_many_requests" }, 429, { "Retry-After": "0" }) : json({ regions: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.regions_list()).resolves.toEqual({ regions: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError once retries are exhausted on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "server_error", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.vpcs_list().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ id: "server_error", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "unauthorized", message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.tags_list()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.sizes_list()).rejects.toThrow("Malformed JSON response");
  });

  test("forwards caller aborts to fetch", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.snapshots_list({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("blocks SSRF-prone base URLs and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v2/account")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "ok" } });
    await expect(client.actions_list({ headers: { "X-Evil": "a\r\nb" } })).rejects.toThrow("Invalid CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(290);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      OPERATIONS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected_field: true }).success).toBe(false);
    }
  });

  test("required path parameters are enforced by the Zod schema", () => {
    const operation = OPERATIONS.find((entry) => entry.operationId === "droplets_get");
    if (!operation) throw new Error("droplets_get missing");
    const schema = operationSchema(operation);
    expect(schema.safeParse({ droplet_id: 7 }).success).toBe(true);
    expect(schema.safeParse({}).success).toBe(false);
    expect(schema.safeParse({ droplet_id: "nope-extra" }).success).toBe(false);
  });

  test("tool handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json({ tag: { name: "prod" } }));
    const server = createMcpServer(new OrchidClient({ fetch, token: "t" }));
    const result = await server.callTool("tags_get", { tag_id: "prod" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"tag":{"name":"prod"}}');
    expect(calls[0]?.url.pathname).toBe("/v2/tags/prod");
  });

  test("tool handler reports validation and HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ id: "unauthorized", message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("droplets_get", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("droplets_get", { droplet_id: 1 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(290);
  });
});
