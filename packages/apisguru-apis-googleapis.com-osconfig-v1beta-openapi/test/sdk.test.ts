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

const SPEC_ENDPOINTS = [
  "POST /v1beta/{instance}:lookupEffectiveGuestPolicy",
  "DELETE /v1beta/{name}",
  "GET /v1beta/{name}",
  "PATCH /v1beta/{name}",
  "POST /v1beta/{name}:cancel",
  "POST /v1beta/{name}:pause",
  "POST /v1beta/{name}:resume",
  "GET /v1beta/{parent}/guestPolicies",
  "POST /v1beta/{parent}/guestPolicies",
  "GET /v1beta/{parent}/instanceDetails",
  "GET /v1beta/{parent}/patchDeployments",
  "POST /v1beta/{parent}/patchDeployments",
  "GET /v1beta/{parent}/patchJobs",
  "POST /v1beta/{parent}/patchJobs:execute",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual(SPEC_ENDPOINTS);
    expect(new Set(keys).size).toBe(SPEC_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listGuestPolicies hits the parent path and forwards pagination", async () => {
    const payload = { guestPolicies: [{ name: "projects/1/guestPolicies/a" }], nextPageToken: "n" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listGuestPolicies("projects/123", { pageSize: 5, pageToken: "t" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://osconfig.googleapis.com");
    expect(url.pathname).toBe("/v1beta/projects/123/guestPolicies");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("t");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createGuestPolicy sends a JSON body and the guestPolicyId query", async () => {
    const created = { name: "projects/1/guestPolicies/a", etag: "e" };
    const { fetch, calls } = mockFetch(() => json(created));
    const client = createClient({ fetch, apiKey: "api-key", accessToken: "oauth-token" });
    const result = await client.createGuestPolicy(
      "projects/1",
      { name: "a" },
      { query: { guestPolicyId: "a" } }
    );
    expect(result).toEqual(created);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta/projects/1/guestPolicies");
    expect(url.searchParams.get("guestPolicyId")).toBe("a");
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer oauth-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "a" });
  });

  test("path parameters are encoded and dispatch the right verbs", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.getPatchJob("projects/1/patchJobs/j");
    await client.deletePatchDeployment("projects/1/patchDeployments/d");
    await client.patchPatchDeployment("projects/1/patchDeployments/d", { description: "x" });
    await client.cancelPatchJob("projects/1/patchJobs/j");
    await client.pausePatchDeployment("projects/1/patchDeployments/d");
    await client.resumePatchDeployment("projects/1/patchDeployments/d");
    expect(calls.map((call) => call.method)).toEqual([
      "GET",
      "DELETE",
      "PATCH",
      "POST",
      "POST",
      "POST",
    ]);
    expect(new URL(calls[3]?.url ?? "").pathname).toBe("/v1beta/projects/1/patchJobs/j:cancel");
    expect(new URL(calls[5]?.url ?? "").pathname).toBe("/v1beta/projects/1/patchDeployments/d:resume");
    expect(() => client.buildUrl("/v1beta/{name}", {})).toThrow("Missing path parameter");
  });

  test("executePatchJob posts the request body to the execute path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/1/patchJobs/j" }));
    const client = new OrchidClient({ fetch });
    await client.executePatchJob("projects/1", { dryRun: true, instanceFilter: { all: true } });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta/projects/1/patchJobs:execute");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      dryRun: true,
      instanceFilter: { all: true },
    });
  });

  test("lookupEffectiveGuestPolicy and instance details list round-trip", async () => {
    const responses = [{ packages: [] }, { patchJobInstanceDetails: [], nextPageToken: "n" }];
    const { fetch, calls } = mockFetch((_url, _init, call) => json(responses[call - 1]));
    const client = new OrchidClient({ fetch });
    const policy = await client.lookupEffectiveGuestPolicy("zones/z/instances/i", {
      osShortName: "debian",
    });
    expect(policy).toEqual({ packages: [] });
    const details = await client.listPatchJobInstanceDetails("projects/1/patchJobs/j", {
      filter: "state=FAILED",
    });
    expect(details.nextPageToken).toBe("n");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta/zones/z/instances/i:lookupEffectiveGuestPolicy");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("filter")).toBe("state=FAILED");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ name: "ok" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getPatchJob("projects/1/patchJobs/j")).resolves.toEqual({ name: "ok" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getPatchJob("projects/1/patchJobs/j").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "denied" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listPatchJobs("projects/1")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listPatchDeployments("projects/1")).rejects.toThrow("Malformed JSON response");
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
      client.getPatchJob("projects/1/patchJobs/j", { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1beta/{parent}/patchJobs", { parent: "projects/1" })).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({}));
    const injected = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(injected.getPatchJob("projects/1/patchJobs/j")).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(SPEC_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
    }
  });

  test("list_guest_policies handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ guestPolicies: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_guest_policies");
    if (!tool) {
      throw new Error("list_guest_policies tool missing");
    }
    const result = await tool.handler({ parent: "projects/1", pageSize: 3 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"guestPolicies":[]}');
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta/projects/1/guestPolicies");
    expect(url.searchParams.get("pageSize")).toBe("3");
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "denied" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_patch_job", { name: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_patch_job", { name: "projects/1/patchJobs/j" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("execute_patch_job forwards its body and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/1/patchJobs/j" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("execute_patch_job", {
      parent: "projects/1",
      body: { dryRun: true },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ dryRun: true });
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SPEC_ENDPOINTS.length);
  });
});

describe("Hardening", () => {
  test("rejects path traversal in resource names", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/v1beta/{name}", { name: "projects/1/../../etc" })).toThrow(
      "Path traversal segment rejected"
    );
    expect(() => client.buildUrl("/v1beta/{name}", { name: ".." })).toThrow(
      "Path traversal segment rejected"
    );
  });

  test("encodes reserved characters inside a single resource segment", () => {
    const client = new OrchidClient();
    const url = client.buildUrl("/v1beta/{name}", { name: "projects/1/patchJobs/a b" });
    expect(url.pathname).toBe("/v1beta/projects/1/patchJobs/a%20b");
  });
});
