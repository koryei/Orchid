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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual([
      "POST /v1beta1/{attestor}:validateAttestationOccurrence",
      "DELETE /v1beta1/{name}",
      "GET /v1beta1/{name}",
      "PUT /v1beta1/{name}",
      "GET /v1beta1/{parent}/attestors",
      "POST /v1beta1/{parent}/attestors",
      "GET /v1beta1/{resource}:getIamPolicy",
      "POST /v1beta1/{resource}:setIamPolicy",
      "POST /v1beta1/{resource}:testIamPermissions",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("binaryauthorization."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAttestors hits the parent path and forwards paging params", async () => {
    const { fetch, calls } = mockFetch(() => json({ attestors: [{ name: "projects/p/attestors/a" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listAttestors("projects/demo", { pageSize: 5, pageToken: "tok" });
    expect(result.attestors?.[0]?.name).toBe("projects/p/attestors/a");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://binaryauthorization.googleapis.com");
    expect(url.pathname).toBe("/v1beta1/projects/demo/attestors");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("tok");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createAttestor sends a JSON body and attestorId query", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/demo/attestors/new" }));
    const client = createClient({ fetch, apiKey: "client-key" });
    const created = await client.createAttestor("projects/demo", { description: "demo" }, { attestorId: "new" });
    expect(created.name).toBe("projects/demo/attestors/new");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta1/projects/demo/attestors");
    expect(url.searchParams.get("attestorId")).toBe("new");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ description: "demo" });
  });

  test("getSystemPolicy and deleteAttestor share the {name} template", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ name: "locations/global/policy" }) : json({})
    );
    const client = new OrchidClient({ fetch });
    const policy = await client.getSystemPolicy("locations/global/policy");
    expect(policy.name).toBe("locations/global/policy");
    await client.deleteAttestor("projects/demo/attestors/gone");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v1beta1/projects/demo/attestors/gone");
  });

  test("updateAttestor uses PUT with the attestor body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/demo/attestors/a", etag: "e2" }));
    const client = new OrchidClient({ fetch });
    const updated = await client.updateAttestor("projects/demo/attestors/a", { etag: "e2" });
    expect(updated.etag).toBe("e2");
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ etag: "e2" });
  });

  test("IAM helpers target action-suffixed paths", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) return json({ etag: "abc", version: 3 });
      if (call === 2) return json({ permissions: ["binaryauthorization.attestors.get"] });
      return json({ version: 3 });
    });
    const client = new OrchidClient({ fetch });
    const resource = "projects/demo/policy";
    const policy = await client.getIamPolicy(resource, { requestedPolicyVersion: 3 });
    expect(policy.version).toBe(3);
    const perms = await client.testIamPermissions(resource, { permissions: ["binaryauthorization.attestors.get"] });
    expect(perms.permissions).toEqual(["binaryauthorization.attestors.get"]);
    await client.setIamPolicy(resource, { policy: { version: 3 } });
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([
      "/v1beta1/projects/demo/policy:getIamPolicy",
      "/v1beta1/projects/demo/policy:testIamPermissions",
      "/v1beta1/projects/demo/policy:setIamPolicy",
    ]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("options.requestedPolicyVersion")).toBe("3");
  });

  test("validateAttestationOccurrence encodes custom-method path params", async () => {
    const { fetch, calls } = mockFetch(() => json({ result: "VERIFIED" }));
    const client = new OrchidClient({ fetch });
    const result = await client.validateAttestationOccurrence("projects/demo/attestors/a", {
      occurrenceNote: "projects/demo/notes/n",
      occurrenceResourceUri: "gcr.io/img:tag",
    });
    expect(result.result).toBe("VERIFIED");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v1beta1/projects/demo/attestors/a:validateAttestationOccurrence"
    );
    expect(calls[0]?.method).toBe("POST");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ attestors: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAttestors("projects/demo")).resolves.toEqual({ attestors: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getSystemPolicy("locations/global/policy").catch((err: unknown) => err);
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
    await expect(client.deleteAttestor("projects/demo/attestors/a")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getSystemPolicy("locations/global/policy")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listAttestors("projects/demo", {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and cross-origin paths", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1beta1/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "https://example.test" }).buildUrl("//evil.test/v1beta1/x")).toThrow(
      "URL origin mismatch (SSRF blocked)"
    );
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.getSystemPolicy("locations/global/policy")).rejects.toThrow("Invalid CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(keys).toEqual(
      [
        "POST /v1beta1/{attestor}:validateAttestationOccurrence",
        "DELETE /v1beta1/{name}",
        "GET /v1beta1/{name}",
        "PUT /v1beta1/{name}",
        "GET /v1beta1/{parent}/attestors",
        "POST /v1beta1/{parent}/attestors",
        "GET /v1beta1/{resource}:getIamPolicy",
        "POST /v1beta1/{resource}:setIamPolicy",
        "POST /v1beta1/{resource}:testIamPermissions",
      ].sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("create_attestor handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ name: "projects/demo/attestors/a" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "create_attestor");
    if (!tool) {
      throw new Error("create_attestor tool missing");
    }
    const result = await tool.handler({ parent: "projects/demo", attestorId: "a", attestor: { name: "projects/demo/attestors/a" } });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ name: "projects/demo/attestors/a" });
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "denied" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("list_attestors", { parent: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_system_policy", { name: "locations/global/policy" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("test_iam_permissions handler passes permissions through", async () => {
    const { fetch, calls } = mockFetch(() => json({ permissions: ["a.b"] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("test_iam_permissions", {
      resource: "projects/demo/policy",
      permissions: ["a.b"],
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ permissions: ["a.b"] });
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ permissions: ["a.b"] });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });
});
