import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  encodeSegment,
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
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "DELETE /v1/{name}",
      "GET /v1/{name}",
      "GET /v1/{name}/locations",
      "GET /v1/{name}/operations",
      "POST /v1/{name}:cancel",
      "GET /v1/{resource}:getIamPolicy",
      "POST /v1/{resource}:setIamPolicy",
      "POST /v1/{resource}:testIamPermissions",
    ]);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("getOperation hits /v1/{name} and decodes the operation", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/abc", done: true }));
    const client = new OrchidClient({ fetch });
    const op = await client.getOperation({ name: "projects/demo/locations/us-east1/operations/abc" });
    expect(op.name).toBe("operations/abc");
    expect(op.done).toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://gameservices.googleapis.com/v1/projects%2Fdemo%2Flocations%2Fus-east1%2Foperations%2Fabc"
    );
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("deleteOperation issues DELETE with the encoded operation name", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await client.deleteOperation({ name: "operations/xyz" });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://gameservices.googleapis.com/v1/operations%2Fxyz");
  });

  test("listLocations forwards filter, pageSize, pageToken and unrevealed flag", async () => {
    const { fetch, calls } = mockFetch(() => json({ locations: [{ locationId: "us-east1" }], nextPageToken: "n" }));
    const client = new OrchidClient({ fetch });
    const page = await client.listLocations({
      name: "projects/demo",
      filter: "displayName=tokyo",
      includeUnrevealedLocations: true,
      pageSize: 5,
      pageToken: "tok",
    });
    expect(page.nextPageToken).toBe("n");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects%2Fdemo/locations");
    expect(url.searchParams.get("filter")).toBe("displayName=tokyo");
    expect(url.searchParams.get("includeUnrevealedLocations")).toBe("true");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("tok");
  });

  test("listOperations forwards the standard list parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ operations: [] }));
    const client = new OrchidClient({ fetch });
    await client.listOperations({ name: "projects/demo/locations/us-east1", filter: "done=true", pageSize: 2 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects%2Fdemo%2Flocations%2Fus-east1/operations");
    expect(url.searchParams.get("filter")).toBe("done=true");
    expect(url.searchParams.get("pageSize")).toBe("2");
  });

  test("cancelOperation posts a JSON body to /v1/{name}:cancel", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.cancelOperation({ name: "operations/abc" }, {});
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://gameservices.googleapis.com/v1/operations%2Fabc:cancel");
    expect(calls[0]?.body).toBe("{}");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("getIamPolicy sends options.requestedPolicyVersion", async () => {
    const { fetch, calls } = mockFetch(() => json({ version: 3, bindings: [] }));
    const client = new OrchidClient({ fetch });
    const policy = await client.getIamPolicy({
      resource: "projects/demo/locations/us-east1/gameServerDeployments/gsd",
      "options.requestedPolicyVersion": 3,
    });
    expect(policy.version).toBe(3);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/v1/projects%2Fdemo%2Flocations%2Fus-east1%2FgameServerDeployments%2Fgsd:getIamPolicy"
    );
    expect(url.searchParams.get("options.requestedPolicyVersion")).toBe("3");
  });

  test("setIamPolicy posts the policy body and returns the updated policy", async () => {
    const { fetch, calls } = mockFetch(() => json({ version: 1, etag: "abc" }));
    const client = new OrchidClient({ fetch });
    const result = await client.setIamPolicy(
      { resource: "projects/demo/locations/us-east1/gameServerDeployments/gsd" },
      { policy: { version: 1, bindings: [{ role: "roles/viewer", members: ["user:a@example.com"] }] } }
    );
    expect(result.etag).toBe("abc");
    const body = JSON.parse(calls[0]?.body ?? "{}");
    expect(body.policy.bindings[0].role).toBe("roles/viewer");
  });

  test("testIamPermissions posts the permission list", async () => {
    const { fetch, calls } = mockFetch(() => json({ permissions: ["gameservices.deployments.get"] }));
    const client = new OrchidClient({ fetch });
    const res = await client.testIamPermissions(
      { resource: "projects/demo/locations/us-east1/gameServerDeployments/gsd" },
      { permissions: ["gameservices.deployments.get"] }
    );
    expect(res.permissions).toEqual(["gameservices.deployments.get"]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ permissions: ["gameservices.deployments.get"] });
  });

  test("sends the bearer token from accessToken", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    await client.getOperation({ name: "operations/abc" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ name: "operations/abc" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getOperation({ name: "operations/abc" })).resolves.toEqual({ name: "operations/abc" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listLocations({ name: "projects/demo" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 403 } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getOperation({ name: "operations/abc" })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations({ name: "projects/demo" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getOperation({ name: "operations/abc" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/x")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.getOperation({ name: "operations/abc" })).rejects.toThrow("Invalid CRLF");
  });

  test("encodeSegment neutralises traversal and CRLF payloads", () => {
    expect(encodeSegment("../../etc/passwd")).toBe("..%2F..%2Fetc%2Fpasswd");
    expect(encodeSegment("a\r\nb")).toBe("a%0D%0Ab");
    expect(encodeSegment("it's")).toBe("it%27s");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("locations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ locations: [{ locationId: "us-east1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "locations_list");
    if (!tool) {
      throw new Error("locations_list tool missing");
    }
    const result = await tool.handler({ name: "projects/demo" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ locations: [{ locationId: "us-east1" }] });
  });

  test("operations_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("operations_get", { name: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("operations_get", { name: "operations/abc" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("game_server_deployments_set_iam_policy posts the policy through the handler", async () => {
    const { fetch, calls } = mockFetch(() => json({ version: 1 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "game_server_deployments_set_iam_policy");
    if (!tool) {
      throw new Error("set_iam_policy tool missing");
    }
    const result = await tool.handler({
      resource: "projects/demo/locations/us-east1/gameServerDeployments/gsd",
      policy: { version: 1, bindings: [{ role: "roles/owner", members: ["user:a@example.com"] }] },
      updateMask: "bindings,etag",
    });
    expect(result.isError).toBeUndefined();
    const body = JSON.parse(calls[0]?.body ?? "{}");
    expect(body.updateMask).toBe("bindings,etag");
    expect(body.policy.bindings[0].members).toEqual(["user:a@example.com"]);
  });

  test("unknown tools return an error result and listTools mirrors MCP_TOOLS", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
