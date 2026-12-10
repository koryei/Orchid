import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(22);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(22);
    expect(keys).toContain("GET /v1/{location}/registrations:searchDomains");
    expect(keys).toContain("DELETE /v1/{name}");
    expect(keys).toContain("POST /v1/{resource}:testIamPermissions");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getRegistration fills the path template and sends bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p/locations/global/registrations/a.com" }));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const registration = await client.getRegistration({ name: "projects/p/locations/global/registrations/a.com" });
    expect(registration.name).toBe("projects/p/locations/global/registrations/a.com");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://domains.googleapis.com/v1/projects/p/locations/global/registrations/a.com"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listRegistrations forwards filter and paging query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ registrations: [], nextPageToken: "n1" }));
    const client = createClient({ fetch, apiKey: "client-key" });
    const page = await client.listRegistrations({
      parent: "projects/demo/locations/global",
      filter: 'domainName="example.com"',
      pageSize: 25,
      pageToken: "p2",
    });
    expect(page.nextPageToken).toBe("n1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/demo/locations/global/registrations");
    expect(url.searchParams.get("filter")).toBe('domainName="example.com"');
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("p2");
    expect(url.searchParams.get("key")).toBe("client-key");
  });

  test("patchRegistration sends the JSON body and update mask", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op1", done: false }));
    const client = new OrchidClient({ fetch });
    const operation = await client.patchRegistration({
      name: "projects/p/locations/global/registrations/a.com",
      updateMask: "labels",
      body: { labels: { team: "dns" } },
    });
    expect(operation.name).toBe("operations/op1");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.searchParams.get("updateMask")).toBe("labels");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ labels: { team: "dns" } });
  });

  test("getIamPolicy maps requestedPolicyVersion to the dotted query name", async () => {
    const { fetch, calls } = mockFetch(() => json({ version: 3, bindings: [] }));
    const client = new OrchidClient({ fetch });
    const policy = await client.getIamPolicy({
      resource: "projects/p/locations/global/registrations/a.com",
      requestedPolicyVersion: 3,
    });
    expect(policy.version).toBe(3);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("options.requestedPolicyVersion")).toBe("3");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "slow down" } }, 429, { "Retry-After": "0" }) : json({ locations: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listLocations({ name: "projects/p" })).resolves.toEqual({ locations: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.searchDomains({ location: "projects/p/locations/global", query: "orchid" }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad key" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listOperations({ name: "projects/p" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getRegistration({ name: "projects/p/locations/global/registrations/a.com" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.retrieveAuthorizationCode(
        { registration: "projects/p/locations/global/registrations/a.com" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path params", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/{name}")).toThrow("Unsupported protocol");
    const safe = new OrchidClient({ baseUrl: "https://domains.googleapis.com" });
    expect(() => safe.deleteRegistration({ name: "" })).toThrow("Missing path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(22);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(22);
    const names = new Set(MCP_TOOLS.map((tool) => tool.name));
    expect(names.size).toBe(22);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("get_registration handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p/locations/global/registrations/a.com" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_registration");
    if (!tool) {
      throw new Error("get_registration tool missing");
    }
    const result = await tool.handler({ name: "projects/p/locations/global/registrations/a.com" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"name":"projects/p/locations/global/registrations/a.com"}');
    expect(calls).toHaveLength(1);
  });

  test("register_domain handler validates input and posts the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op2", done: false }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("register_domain", { parent: "" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("register_domain", {
      parent: "projects/p/locations/global",
      body: { registration: { domainName: "orchid.dev" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/p/locations/global/registrations:register");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ registration: { domainName: "orchid.dev" } });
  });

  test("HTTP failures become tool errors carrying the status", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad key" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("test_iam_permissions", {
      resource: "projects/p/locations/global/registrations/a.com",
      body: { permissions: ["domains.registrations.get"] },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(22);
    expect(server.name).toBe("apisguru-apis-googleapis.com-domains-v1-openapi");
  });
});
