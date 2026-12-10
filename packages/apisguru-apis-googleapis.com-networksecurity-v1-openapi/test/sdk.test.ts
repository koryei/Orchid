import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkSecurityClient,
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

const parent = "projects/demo/locations/global";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("POST /v1/{addressGroup}:addItems");
    expect(keys).toContain("GET /v1/{name}/locations");
    expect(keys).toContain("PATCH /v1/{name}");
    expect(keys).toContain("POST /v1/{resource}:testIamPermissions");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("networksecurity."))).toBe(true);
  });
});

describe("NetworkSecurityClient", () => {
  test("listAddressGroups encodes the parent path and query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ addressGroups: [{ name: "g1", capacity: 10 }] }));
    const client = new NetworkSecurityClient({ fetch });
    const result = await client.listAddressGroups(parent, { pageSize: 5, pageToken: "tok" });
    expect(result.addressGroups?.[0]?.capacity).toBe(10);

    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://networksecurity.googleapis.com");
    expect(url.pathname).toBe("/v1/projects/demo/locations/global/addressGroups");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("tok");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("address group item mutations POST JSON bodies to colon actions", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op-1", done: false }));
    const client = createClient({ fetch });
    const add = await client.addAddressGroupItems(`${parent}/addressGroups/g`, { items: ["10.0.0.0/8"] });
    expect(add.name).toBe("operations/op-1");
    await client.cloneAddressGroupItems(`${parent}/addressGroups/g`, { sourceAddressGroup: "src" });
    await client.removeAddressGroupItems(`${parent}/addressGroups/g`, { items: ["10.0.0.0/8"] });

    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v1/projects/demo/locations/global/addressGroups/g:addItems",
      "/v1/projects/demo/locations/global/addressGroups/g:cloneItems",
      "/v1/projects/demo/locations/global/addressGroups/g:removeItems",
    ]);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ items: ["10.0.0.0/8"] });
  });

  test("url list CRUD maps to GET, PATCH and DELETE on /v1/{name}", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.searchParams.get("force") === "true") return json({ name: "operations/del" });
      return json({ name: `${parent}/urlLists/l`, values: ["a.com"] });
    });
    const client = new NetworkSecurityClient({ fetch });
    const got = await client.getUrlList(`${parent}/urlLists/l`);
    expect(got.values).toEqual(["a.com"]);
    await client.updateUrlList(`${parent}/urlLists/l`, { values: ["b.com"] }, { updateMask: "values" });
    await client.deleteUrlList(`${parent}/urlLists/l`, { force: true });

    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      `GET /v1/${parent}/urlLists/l`,
      `PATCH /v1/${parent}/urlLists/l`,
      `DELETE /v1/${parent}/urlLists/l`,
    ]);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("updateMask")).toBe("values");
    expect(new URL(calls[2]?.url ?? "").searchParams.get("force")).toBe("true");
  });

  test("IAM helpers use the colon verb paths with the dotted query name", async () => {
    const resource = `${parent}/serverTlsPolicies/p`;
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith(":testIamPermissions")
        ? json({ permissions: ["networksecurity.serverTlsPolicies.get"] })
        : json({ version: 3, bindings: [{ role: "roles/viewer", members: ["user:a@b.c"] }] })
    );
    const client = new NetworkSecurityClient({ fetch });
    const policy = await client.getServerTlsPolicyIamPolicy(resource, {
      "options.requestedPolicyVersion": 3,
    });
    expect(policy.version).toBe(3);
    await client.setServerTlsPolicyIamPolicy(resource, { policy: { version: 3 } });
    const perms = await client.testServerTlsPolicyIamPermissions(resource, { permissions: ["x"] });
    expect(perms.permissions).toEqual(["networksecurity.serverTlsPolicies.get"]);

    expect(new URL(calls[0]?.url ?? "").searchParams.get("options.requestedPolicyVersion")).toBe("3");
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `/v1/${resource}:getIamPolicy`,
      `/v1/${resource}:setIamPolicy`,
      `/v1/${resource}:testIamPermissions`,
    ]);
  });

  test("locations and operations listings hit their sub-collections", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/operations")
        ? json({ operations: [{ name: "operations/1", done: true }] })
        : json({ locations: [{ locationId: "global" }] })
    );
    const client = new NetworkSecurityClient({ fetch });
    const locations = await client.listLocations(parent);
    expect(locations.locations?.[0]?.locationId).toBe("global");
    const ops = await client.listOperations(parent, { pageSize: 2 });
    expect(ops.operations?.[0]?.done).toBe(true);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `/v1/${parent}/locations`,
      `/v1/${parent}/operations`,
    ]);
  });

  test("rejects unsafe path parameters and missing parameters", () => {
    const client = new NetworkSecurityClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/v1/{name}", { name: "../secret" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/v1/{name}", { name: "a/../b" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/v1/{name}", { name: "" })).toThrow("Empty path parameter");
    expect(() => client.buildUrl("/v1/{name}", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and foreign origins", () => {
    expect(() => new NetworkSecurityClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/x")).toThrow(
      "Unsupported protocol"
    );
    const client = new NetworkSecurityClient({ baseUrl: "https://example.test/v1" });
    expect(client.buildUrl("/v1/{name}", { name: "projects/p" }).toString()).toBe(
      "https://example.test/v1/v1/projects/p"
    );
  });

  test("retries 429 honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ locations: [] })
    );
    const client = new NetworkSecurityClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listLocations(parent)).resolves.toEqual({ locations: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new NetworkSecurityClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listLocations(parent).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "missing" } }, 404));
    const client = new NetworkSecurityClient({ fetch, maxRetries: 3 });
    await expect(client.getUrlList(`${parent}/urlLists/x`)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new NetworkSecurityClient({ fetch, maxRetries: 0 });
    await expect(client.listLocations(parent)).rejects.toThrow("Malformed JSON response");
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
    const client = new NetworkSecurityClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.listLocations(parent, undefined, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new NetworkSecurityClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.listLocations(parent)).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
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

  test("address_groups_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ addressGroups: [{ name: "g" }] }));
    const tools = createMcpTools(new NetworkSecurityClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "address_groups_list");
    if (!tool) {
      throw new Error("address_groups_list tool missing");
    }
    const result = await tool.handler({ parent, pageSize: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"addressGroups\":[{\"name\":\"g\"}]}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("1");
  });

  test("url_lists_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "denied" } }, 401));
    const server = createMcpServer(new NetworkSecurityClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("url_lists_get", { name: "../etc/passwd" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("url_lists_get", { name: `${parent}/urlLists/x` });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new NetworkSecurityClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-networksecurity-v1-openapi");
  });
});
