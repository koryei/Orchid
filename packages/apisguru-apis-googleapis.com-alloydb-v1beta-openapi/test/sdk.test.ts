import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike, type Method } from "../src/client";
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

/** Reach one of the table-driven methods by name. */
function sdk(client: OrchidClient, name: string): Method {
  const table = client as unknown as Record<string, Method>;
  const found = table[name];
  if (!found) {
    throw new Error(`missing SDK method ${name}`);
  }
  return found;
}

interface SpecDoc {
  readonly paths?: Record<string, Record<string, unknown>>;
}

const SPEC_URL = new URL(
  "../../../specs/valid/apisguru-apis-googleapis.com-alloydb-v1beta-openapi.json",
  import.meta.url
);
const SPEC_DOC = JSON.parse(readFileSync(SPEC_URL, "utf8")) as SpecDoc;
const HTTP_METHODS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;

function specEndpoints(): string[] {
  const out: string[] = [];
  for (const [pathTemplate, operations] of Object.entries(SPEC_DOC.paths ?? {})) {
    for (const verb of HTTP_METHODS) {
      if (operations[verb] && typeof operations[verb] === "object") {
        out.push(`${verb.toUpperCase()} ${pathTemplate}`);
      }
    }
  }
  return out.sort();
}

const PARENT = "projects/demo/locations/us-central1";
const CLUSTER = `${PARENT}/clusters/primary`;
const INSTANCE = `${CLUSTER}/instances/read-1`;
const OPERATION = `${PARENT}/operations/op-1`;

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers 100% of the OpenAPI operations", () => {
    const actual = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    expect(actual).toEqual(specEndpoints());
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });

  test("MCP_TOOLS covers 100% of the OpenAPI operations with strict Zod schemas", () => {
    expect(specEndpoints().length).toBe(24);
    const actual = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(actual).toEqual(specEndpoints());
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ bogusField: 1 }).success).toBe(false);
    }
  });

  test("tool names are unique and derived from the operation ids", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toContain("clusters_instances_get_connection_info");
  });
});

describe("OrchidClient request mapping", () => {
  test("lists clusters with path expansion, filtering and pagination", async () => {
    const payload = { clusters: [{ name: CLUSTER }], nextPageToken: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await sdk(client, "projectsLocationsClustersList")(PARENT, {
      pageSize: 10,
      pageToken: "tok",
      filter: "name:primary",
      orderBy: "name",
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.body).toBeUndefined();
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://alloydb.googleapis.com");
    expect(url.pathname).toBe(`/v1beta/${PARENT}/clusters`);
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("tok");
    expect(url.searchParams.get("filter")).toBe("name:primary");
    expect(url.searchParams.get("orderBy")).toBe("name");
  });

  test("creates a backup with a JSON body and query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: OPERATION }));
    const client = createClient({ fetch });
    const operation = await sdk(client, "projectsLocationsBackupsCreate")(
      PARENT,
      { clusterName: CLUSTER, displayName: "nightly" },
      { backupId: "b1", requestId: "req-1", validateOnly: true }
    );
    expect(operation.name).toBe(OPERATION);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ clusterName: CLUSTER, displayName: "nightly" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1beta/${PARENT}/backups`);
    expect(url.searchParams.get("backupId")).toBe("b1");
    expect(url.searchParams.get("requestId")).toBe("req-1");
    expect(url.searchParams.get("validateOnly")).toBe("true");
  });

  test("gets an operation with a view and deletes one", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ name: OPERATION, done: false }) : json({})
    );
    const client = new OrchidClient({ fetch });
    const operation = await sdk(client, "projectsLocationsOperationsGet")(OPERATION, { view: "INSTANCE_VIEW_FULL" });
    expect(operation.done).toBe(false);
    const empty = await sdk(client, "projectsLocationsOperationsDelete")(OPERATION, { requestId: "req-2" });
    expect(empty).toEqual({});
    const getUrl = new URL(calls[0]?.url ?? "");
    expect(getUrl.pathname).toBe(`/v1beta/${OPERATION}`);
    expect(getUrl.searchParams.get("view")).toBe("INSTANCE_VIEW_FULL");
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("requestId")).toBe("req-2");
  });

  test("patches a user with an update mask and per-call access token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: `${CLUSTER}/users/app` }));
    const client = new OrchidClient({ fetch });
    await sdk(client, "projectsLocationsClustersUsersPatch")(
      `${CLUSTER}/users/app`,
      { databaseRoles: ["app"] },
      { updateMask: "databaseRoles", allowMissing: true, accessToken: "call-token" }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.searchParams.get("updateMask")).toBe("databaseRoles");
    expect(url.searchParams.get("allowMissing")).toBe("true");
    expect(url.searchParams.get("access_token")).toBe("call-token");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ databaseRoles: ["app"] });
  });

  test("sends the bearer token header and default API key", async () => {
    const { fetch, calls } = mockFetch(() => json({ supportedDatabaseFlags: [] }));
    const client = new OrchidClient({ fetch, accessToken: "secret-token", apiKey: "api-key" });
    await sdk(client, "projectsLocationsSupportedDatabaseFlagsList")(PARENT);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("key")).toBe("api-key");
  });

  test("percent-encodes path parameters and rejects missing ones", async () => {
    const { fetch, calls } = mockFetch(() => json({ instances: [] }));
    const client = new OrchidClient({ fetch });
    const list = sdk(client, "projectsLocationsClustersInstancesList");
    await list(`${PARENT}/clusters/a b?c`, { pageSize: 1 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1beta/${PARENT}/clusters/a%20b%3Fc/instances`);
    await expect(list("")).rejects.toThrow("Missing required path parameter");
  });

  test("every table-driven method is present on the client", () => {
    const client = new OrchidClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const name = endpoint.operationId
        .split(".")
        .slice(1)
        .reduce(
          (acc, part, index) => (index === 0 ? part : acc + part.charAt(0).toUpperCase() + part.slice(1)),
          ""
        );
      expect(typeof sdk(client, name)).toBe("function");
    }
  });
});

describe("OrchidClient resilience and hardening", () => {
  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ locations: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(sdk(client, "projectsLocationsList")(PARENT)).resolves.toEqual({ locations: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await sdk(client, "projectsLocationsList")(PARENT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(sdk(client, "projectsLocationsOperationsCancel")(OPERATION)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(sdk(client, "projectsLocationsList")(PARENT)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(sdk(client, "projectsLocationsList")(PARENT, {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects non-HTTP base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1beta/x")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(sdk(client, "projectsLocationsList")(PARENT)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("direct calls accept a path, params, body and options", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const result = await client.call("POST", "/v1beta/x:restart", { requestId: "r1" }, { a: 1 });
    expect(result).toEqual({ ok: true });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ a: 1 });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("requestId")).toBe("r1");
  });
});

describe("MCP server", () => {
  test("handler executes the SDK call for a real operation", async () => {
    const { fetch, calls } = mockFetch(() => json({ connectionInfo: { ipAddress: "10.0.0.1" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "clusters_instances_get_connection_info");
    if (!tool) {
      throw new Error("clusters_instances_get_connection_info tool missing");
    }
    const result = await tool.handler({ parent: INSTANCE, requestId: "req-3" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"connectionInfo\":{\"ipAddress\":\"10.0.0.1\"}}");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1beta/${INSTANCE}/connectionInfo`);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("requestId")).toBe("req-3");
  });

  test("write handlers forward the body and report HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "denied" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("clusters_instances_restart", {
      name: INSTANCE,
      body: { validateOnly: true },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("HTTP 403")).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ validateOnly: true });
  });

  test("invalid input is rejected by the strict schema", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("backups_list", { parent: PARENT, unexpected: true });
    expect(result.isError).toBe(true);
  });

  test("missing path parameters are rejected by the schema", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("backups_list", {});
    expect(result.isError).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-alloydb-v1beta-openapi");
  });
});
