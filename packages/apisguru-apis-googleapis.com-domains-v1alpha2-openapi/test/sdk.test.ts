import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

describe("SDK endpoint manifest", () => {
  test("covers all 22 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(22);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toContain("GET /v1alpha2/{name}/locations");
    expect(keys).toContain("POST /v1alpha2/{resource}:setIamPolicy");
    expect(new Set(keys).size).toBe(22);
  });
});

describe("OrchidClient", () => {
  test("getRegistration hits the templated path and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p/locations/global/registrations/example.com" }));
    const client = new OrchidClient({ fetch });
    const registration = await client.getRegistration({
      name: "projects/p/locations/global/registrations/example.com",
    });
    expect(registration.name).toBe("projects/p/locations/global/registrations/example.com");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://domains.googleapis.com/v1alpha2/projects/p/locations/global/registrations/example.com"
    );
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends bearer auth and serialises PATCH bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1", done: true }));
    const client = createClient({ fetch, bearerToken: "secret-token" });
    await client.patchRegistration({
      name: "projects/p/locations/global/registrations/example.com",
      updateMask: "labels",
      body: { labels: { team: "dns" } },
    });
    const call = calls[0];
    expect(call?.method).toBe("PATCH");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ labels: { team: "dns" } });
    expect(new URL(call?.url ?? "").searchParams.get("updateMask")).toBe("labels");
  });

  test("maps common query parameters onto the URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ locations: [] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test" });
    await client.listLocations({
      name: "projects/p",
      filter: "displayName=tokyo",
      pageSize: 5,
      pageToken: "next",
      prettyPrint: true,
      alt: "json",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v1alpha2/projects/p/locations");
    expect(url.searchParams.get("filter")).toBe("displayName=tokyo");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("next");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("alt")).toBe("json");
  });

  test("getIamPolicy forwards options.requestedPolicyVersion", async () => {
    const { fetch, calls } = mockFetch(() => json({ version: 3 }));
    const client = new OrchidClient({ fetch });
    const policy = await client.getIamPolicy({ resource: "projects/p", requestedPolicyVersion: 3 });
    expect(policy.version).toBe(3);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("options.requestedPolicyVersion")).toBe("3");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ code: "ABC123" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.retrieveAuthorizationCode({
      registration: "projects/p/locations/global/registrations/example.com",
    });
    expect(result.code).toBe("ABC123");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations({ name: "projects/p" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "denied" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.searchDomains({ location: "projects/p/locations/global", query: "example" })).rejects.toThrow(
      "HTTP 403"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.deleteRegistration({ name: "projects/p/locations/global/registrations/x.com" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listLocations({ name: "projects/p" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1alpha2/x")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: b" } });
    await expect(client.getRegistration({ name: "projects/p/locations/global/registrations/x.com" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("requires path parameters for templated operations", async () => {
    const client = new OrchidClient();
    await expect(client.getRegistration({ name: "" })).rejects.toThrow("Missing path parameter: name");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(22);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(22);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("registrations_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ name: "projects/p/locations/global/registrations/x.com" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "registrations_get");
    if (!tool) {
      throw new Error("registrations_get tool missing");
    }
    const result = await tool.handler({ name: "projects/p/locations/global/registrations/x.com" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      name: "projects/p/locations/global/registrations/x.com",
    });
  });

  test("registrations_patch validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("registrations_patch", { name: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("registrations_patch", {
      name: "projects/p/locations/global/registrations/x.com",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("registrations_register forwards the request body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/register", done: false }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("registrations_register", {
      parent: "projects/p/locations/global",
      body: { registration: { domainName: "example.com" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      "https://domains.googleapis.com/v1alpha2/projects/p/locations/global/registrations:register"
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ registration: { domainName: "example.com" } });
  });

  test("registrations_test_iam_permissions returns the decoded permission list", async () => {
    const { fetch } = mockFetch(() => json({ permissions: ["domains.registrations.get"] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("registrations_test_iam_permissions", {
      resource: "projects/p/locations/global/registrations/x.com",
      body: { permissions: ["domains.registrations.get"] },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ permissions: ["domains.registrations.get"] });
  });

  test("unknown tools return an error result and listTools matches the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(22);
  });
});
