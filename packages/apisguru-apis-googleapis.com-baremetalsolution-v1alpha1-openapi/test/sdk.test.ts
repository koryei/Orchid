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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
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
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v1alpha1/{parent}/provisioningQuotas",
      "POST /v1alpha1/{project}/{location}:submitProvisioningConfig",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listProvisioningQuotas hits the project path and returns the decoded body", async () => {
    const payload = {
      nextPageToken: "next",
      provisioningQuotas: [{ instanceQuota: { availableMachineCount: 3, instanceType: "m2", location: "us-east1" } }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const response = await client.listProvisioningQuotas({ parent: "projects/demo" });
    expect(response).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://baremetalsolution.googleapis.com/v1alpha1/projects/demo/provisioningQuotas");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.body).toBeNull();
  });

  test("listProvisioningQuotas forwards pagination and system parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ provisioningQuotas: [] }));
    const client = createClient({ fetch, apiKey: "client-key", prettyPrint: true, alt: "json" });
    await client.listProvisioningQuotas({ parent: "projects/demo", pageSize: 25, pageToken: "abc" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("abc");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("alt")).toBe("json");
  });

  test("submitProvisioningConfig POSTs JSON to the location action path", async () => {
    const config = { ticketId: "t-1", instances: [{ id: "i-1", instanceType: "m2" }] };
    const { fetch, calls } = mockFetch(() => json(config));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/" });
    const result = await client.submitProvisioningConfig({
      project: "projects/demo",
      location: "us-east1",
      body: { email: "ops@example.test", provisioningConfig: config },
    });
    expect(result).toEqual(config);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v1alpha1/projects/demo/us-east1:submitProvisioningConfig");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      email: "ops@example.test",
      provisioningConfig: config,
    });
  });

  test("withSystem merges parameters without mutating the original client", async () => {
    const { fetch, calls } = mockFetch(() => json({ provisioningQuotas: [] }));
    const base = new OrchidClient({ fetch, quotaUser: "tenant-a" });
    const scoped = base.withSystem({ quotaUser: "tenant-b", fields: "provisioningQuotas" });
    await scoped.listProvisioningQuotas({ parent: "projects/demo" });
    await base.listProvisioningQuotas({ parent: "projects/demo" });
    const first = new URL(calls[0]?.url ?? "");
    const second = new URL(calls[1]?.url ?? "");
    expect(first.searchParams.get("quotaUser")).toBe("tenant-b");
    expect(first.searchParams.get("fields")).toBe("provisioningQuotas");
    expect(second.searchParams.get("quotaUser")).toBe("tenant-a");
    expect(second.searchParams.get("fields")).toBeNull();
    expect(scoped.baseUrl).toBe(base.baseUrl);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ provisioningQuotas: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listProvisioningQuotas({ parent: "projects/demo" })).resolves.toEqual({
      provisioningQuotas: [],
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.submitProvisioningConfig({ project: "p", location: "l" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "permission denied" } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listProvisioningQuotas({ parent: "projects/demo" })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listProvisioningQuotas({ parent: "projects/demo" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listProvisioningQuotas({ parent: "projects/demo" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects cross-origin and unsupported base URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1alpha1")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "https://ok.test" }).buildUrl("//evil.test/x")).toThrow(
      "Path must be absolute and same-origin"
    );
    expect(() => new OrchidClient({ baseUrl: "https://ok.test" }).buildUrl("v1alpha1")).toThrow(
      "Path must be absolute and same-origin"
    );
  });

  test("rejects empty path parameters, dot segments and CRLF header injection", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.listProvisioningQuotas({ parent: "" })).rejects.toThrow(
      "Path parameter must not be empty"
    );
    await expect(client.listProvisioningQuotas({ parent: "projects/../admin" })).rejects.toThrow(
      "Invalid path parameter segment"
    );
    await expect(client.listProvisioningQuotas({ parent: "projects//demo" })).rejects.toThrow(
      "Invalid path parameter segment"
    );
    const hostile = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "a\r\nInjected: 1" },
    });
    await expect(hostile.listProvisioningQuotas({ parent: "projects/demo" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /v1alpha1/{parent}/provisioningQuotas",
      "POST /v1alpha1/{project}/{location}:submitProvisioningConfig",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_provisioning_quotas handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ provisioningQuotas: [{ instanceQuota: { location: "us-east1" } }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_provisioning_quotas");
    if (!tool) {
      throw new Error("list_provisioning_quotas tool missing");
    }
    const result = await tool.handler({ parent: "projects/demo", pageSize: 5 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      provisioningQuotas: [{ instanceQuota: { location: "us-east1" } }],
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha1/projects/demo/provisioningQuotas");
    expect(url.searchParams.get("pageSize")).toBe("5");
  });

  test("submit_provisioning_config handler posts the validated body", async () => {
    const { fetch, calls } = mockFetch(() => json({ ticketId: "t-9" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("submit_provisioning_config", {
      project: "projects/demo",
      location: "us-east1",
      email: "ops@example.test",
      provisioningConfig: { networks: [{ cidr: "10.0.0.0/24", type: "PRIVATE" }] },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ ticketId: "t-9" });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      email: "ops@example.test",
      provisioningConfig: { networks: [{ cidr: "10.0.0.0/24", type: "PRIVATE" }] },
    });
  });

  test("handlers reject invalid input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad key" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("list_provisioning_quotas", { parent: "" });
    expect(invalid.isError).toBe(true);
    const badEnum = await server.callTool("submit_provisioning_config", {
      project: "projects/demo",
      location: "us-east1",
      provisioningConfig: { networks: [{ type: "NOT_A_TYPE" }] },
    });
    expect(badEnum.isError).toBe(true);
    const failure = await server.callTool("list_provisioning_quotas", { parent: "projects/demo" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
    expect(server.name).toBe("apisguru-apis-googleapis.com-baremetalsolution-v1alpha1-openapi");
  });
});
