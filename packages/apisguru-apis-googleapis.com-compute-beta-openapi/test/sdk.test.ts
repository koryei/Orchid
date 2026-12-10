import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  operationMethodName,
  operations,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, OPERATION_COUNT, buildInputSchema, createMcpServer, pathPlaceholders } from "../src/mcp";
import { SPEC_OPERATIONS } from "../src/metadata";

const SLUG = "apisguru-apis-googleapis.com-compute-beta-openapi";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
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

function specOperations(): { method: string; path: string }[] {
  const specPath = path.join(import.meta.dir, "..", "..", "..", "specs", "valid", `${SLUG}.json`);
  const doc = JSON.parse(readFileSync(specPath, "utf8")) as {
    paths?: Record<string, Record<string, unknown>>;
  };
  const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
  const found: { method: string; path: string }[] = [];
  for (const [route, item] of Object.entries(doc.paths ?? {})) {
    for (const method of methods) {
      if (item[method] && typeof item[method] === "object") {
        found.push({ method: method.toUpperCase(), path: route });
      }
    }
  }
  return found;
}

describe("SDK endpoint manifest", () => {
  test("covers 100% of the OpenAPI operations with unique keys", () => {
    const spec = specOperations();
    expect(spec.length).toBeGreaterThan(0);
    expect(SDK_ENDPOINTS.length).toBe(spec.length);
    expect(OPERATION_COUNT).toBe(spec.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(sdkKeys.size).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of spec) {
      expect(sdkKeys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("metadata table mirrors the endpoint manifest", () => {
    expect(SPEC_OPERATIONS.length).toBe(SDK_ENDPOINTS.length);
    for (let index = 0; index < SPEC_OPERATIONS.length; index += 1) {
      const meta = SPEC_OPERATIONS[index];
      const endpoint = SDK_ENDPOINTS[index];
      expect(meta?.method).toBe(endpoint?.method);
      expect(meta?.path).toBe(endpoint?.path);
      expect(meta?.operationId).toBe(endpoint?.operationId);
    }
  });

  test("exposes per-operation helpers keyed by method name", () => {
    expect(operationMethodName("compute.projects.get")).toBe("compute_projects_get");
    const first = SDK_ENDPOINTS[0];
    if (!first) {
      throw new Error("empty manifest");
    }
    expect(typeof operations[operationMethodName(first.operationId)]).toBe("function");
  });
});

describe("OrchidClient", () => {
  test("builds URLs, fills path placeholders and serialises query params", () => {
    const client = new OrchidClient();
    const url = client.buildUrl(
      "/projects/{project}/zones/{zone}/instances/{instance}",
      { filter: "status = RUNNING", maxResults: 10, returnPartialSuccess: false, pageToken: undefined },
      { project: "demo", zone: "us-central1-a", instance: "vm 1" }
    );
    expect(url.origin).toBe("https://compute.googleapis.com");
    expect(url.pathname).toBe("/compute/beta/projects/demo/zones/us-central1-a/instances/vm%201");
    expect(url.searchParams.get("filter")).toBe("status = RUNNING");
    expect(url.searchParams.get("maxResults")).toBe("10");
    expect(url.searchParams.get("returnPartialSuccess")).toBe("false");
    expect(url.searchParams.has("pageToken")).toBe(false);
  });

  test("performs a GET request with JSON headers and decodes the payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ kind: "compute#project", id: "42" }));
    const client = new OrchidClient({ fetch });
    const result = await client.call<{ id: string }>("compute.projects.get", {
      path: { project: "demo" },
      query: { alt: "json" },
    });
    expect(result.id).toBe("42");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://compute.googleapis.com/compute/beta/projects/demo?alt=json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("performs a POST request with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "op", status: "RUNNING" }));
    const client = createClient({ fetch });
    const payload = { name: "policy-1" };
    const result = await client.call<{ name: string }>("compute.firewallPolicies.insert", {
      query: { parentId: "organizations/1" },
      body: payload,
    });
    expect(result.name).toBe("op");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(payload));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("parentId")).toBe("organizations/1");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("compute.projects.get", { path: { project: "demo" } })).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "backend down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("compute.projects.get").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "backend down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "permission denied" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.call("compute.projects.get")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.call("compute.projects.get")).rejects.toThrow("Malformed JSON response");
  });

  test("propagates caller aborts", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.call("compute.projects.get", {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("blocks cross-origin requests and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/projects/demo")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nHost: evil" } });
    await expect(client.call("compute.projects.get")).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects unknown operation ids", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.call("compute.unknown.method")).rejects.toThrow("Unknown operationId");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS.slice(0, 25)) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpectedParameter: true }).success).toBe(false);
    }
  });

  test("derives path placeholders and required path params", () => {
    expect(pathPlaceholders("/projects/{project}/zones/{zone}/instances/{instance}")).toEqual([
      "project",
      "zone",
      "instance",
    ]);
    const schema = buildInputSchema({
      method: "GET",
      path: "/projects/{project}",
      operationId: "compute.projects.get",
      hasBody: false,
      queryParams: [{ name: "maxResults", type: "i" }],
    });
    expect(schema.safeParse({ project: "demo", maxResults: 5 }).success).toBe(true);
    expect(schema.safeParse({ project: "demo", maxResults: "five" }).success).toBe(false);
    expect(schema.safeParse({}).success).toBe(false);
  });

  test("handler executes the SDK call with path and query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("compute_zones_list", { project: "demo", maxResults: 2 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"items":[]}');
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/compute/beta/projects/demo/zones");
    expect(url.searchParams.get("maxResults")).toBe("2");
  });

  test("handler reports validation and HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "denied" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("compute_zones_list", { unexpectedParameter: 1 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("compute_zones_list", { project: "demo" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
    expect(server.name).toBe(SLUG);
  });
});
