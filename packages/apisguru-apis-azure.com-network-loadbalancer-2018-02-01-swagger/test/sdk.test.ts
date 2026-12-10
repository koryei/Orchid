import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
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

const BASE = "https://management.azure.com";
const LB_ROOT = "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/loadBalancers";

function specEndpoints(): string[] {
  const specPath = join(
    import.meta.dir,
    "..",
    "..",
    "..",
    "specs",
    "valid",
    "apisguru-apis-azure.com-network-loadbalancer-2018-02-01-swagger.json"
  );
  const doc = JSON.parse(readFileSync(specPath, "utf8")) as {
    paths: Record<string, Record<string, { operationId?: string }>>;
  };
  const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
  const out: string[] = [];
  for (const [path, ops] of Object.entries(doc.paths)) {
    for (const method of methods) {
      if (ops[method]) {
        out.push(`${method.toUpperCase()} ${path}`);
      }
    }
  }
  return out;
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation of the specification", () => {
    const manifest = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(manifest).toEqual(specEndpoints().sort());
    expect(manifest).toHaveLength(19);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("loadBalancersListAll hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "lb1" }] }));
    const client = new OrchidClient({ fetch, authToken: "tok" });
    const result = await client.loadBalancersListAll<{ value: { name: string }[] }>("subid");
    expect(result.value[0]?.name).toBe("lb1");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/loadBalancers");
    expect(url.searchParams.get("api-version")).toBe("2018-02-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
  });

  test("loadBalancersGet sends $expand and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "lb" }));
    const client = createClient({ fetch });
    await client.loadBalancersGet("subid", "rg 1", "lb", { expand: "child" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/subid/resourceGroups/${encodeURIComponent("rg 1")}/providers/Microsoft.Network/loadBalancers/lb`
    );
    expect(url.searchParams.get("$expand")).toBe("child");
  });

  test("loadBalancersCreateOrUpdate PUTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "lb" }, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.loadBalancersCreateOrUpdate<{ name: string }>("subid", "rg1", "lb", {
      location: "eastus",
    });
    expect(created.name).toBe("lb");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "eastus" });
  });

  test("loadBalancersUpdateTags PATCHes tags", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const patched = await client.loadBalancersUpdateTags<{ tags: Record<string, string> }>(
      "subid",
      "rg1",
      "lb",
      { tags: { tag1: "value1" } }
    );
    expect(patched.tags.tag1).toBe("value1");
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("loadBalancersDelete resolves with no content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.loadBalancersDelete("subid", "rg1", "lb")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("nested resource helpers build the full child path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "probe1" }));
    const client = new OrchidClient({ fetch });
    await client.loadBalancerProbesGet("subid", "rg1", "lb", "probe1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${LB_ROOT}/lb/probes/probe1`);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.loadBalancerProbesList("subid", "rg1", "lb")).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.loadBalancersList("subid", "rg1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.loadBalancersListAll("subid")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.loadBalancersListAll("subid")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.loadBalancersListAll("subid", { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("blocks path traversal and unsupported base URLs", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl(SDK_ENDPOINTS[0]?.path ?? "", { subscriptionId: "../../etc" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/loadBalancers")).not.toThrow();
    const ftp = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftp.buildUrl("/loadBalancers")).toThrow("Unsupported protocol");
  });

  test("async token provider is resolved per request", async () => {
    let counter = 0;
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      getAuthToken: async () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.loadBalancersListAll("subid");
    await client.loadBalancersListAll("subid");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(keys).toEqual(specEndpoints().sort());
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "lb" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "load_balancers_list");
    if (!tool) {
      throw new Error("load_balancers_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid", resourceGroupName: "rg1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"lb\"}]}");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(LB_ROOT);
  });

  test("create-or-update handler forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "lb" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("load_balancers_create_or_update", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      loadBalancerName: "lb",
      body: { location: "eastus" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "eastus" });
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("load_balancers_get", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("load_balancers_get", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      loadBalancerName: "lb",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(19);
  });
});
