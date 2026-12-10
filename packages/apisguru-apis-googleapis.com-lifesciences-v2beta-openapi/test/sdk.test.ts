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

const OPERATION = { name: "projects/demo/locations/us-central1/operations/op-1", done: true };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /v2beta/{name}",
      "GET /v2beta/{name}/locations",
      "GET /v2beta/{name}/operations",
      "POST /v2beta/{name}:cancel",
      "POST /v2beta/{parent}/pipelines:run",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("lifesciences."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getOperation GETs /v2beta/{name} and decodes the operation", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION));
    const client = new OrchidClient({ fetch });
    const operation = await client.getOperation("projects/demo/locations/us-central1/operations/op-1");
    expect(operation).toEqual(OPERATION);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://lifesciences.googleapis.com/v2beta/projects/demo/locations/us-central1/operations/op-1"
    );
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listLocations forwards filter, paging and common query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ locations: [{ locationId: "us-east1" }] }));
    const client = createClient({ fetch, apiKey: "client-key", accessToken: "bearer-token" });
    const result = await client.listLocations("projects/demo", {
      filter: "displayName=tokyo",
      pageSize: 10,
      pageToken: "next",
      prettyPrint: true,
    });
    expect(result.locations?.[0]?.locationId).toBe("us-east1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2beta/projects/demo/locations");
    expect(url.searchParams.get("filter")).toBe("displayName=tokyo");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("next");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer bearer-token");
  });

  test("listOperations maps xgafv to $gafv wire name and honours custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ operations: [OPERATION] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const result = await client.listOperations("projects/demo", { xgafv: "2", pageSize: 256 });
    expect(result.operations).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v2beta/projects/demo/operations");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("pageSize")).toBe("256");
  });

  test("cancelOperation POSTs a JSON body to /v2beta/{name}:cancel", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.cancelOperation("projects/demo/locations/us-central1/operations/op-1", {});
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      "https://lifesciences.googleapis.com/v2beta/projects/demo/locations/us-central1/operations/op-1:cancel"
    );
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe("{}");
  });

  test("runPipeline POSTs the pipeline to /v2beta/{parent}/pipelines:run", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION));
    const client = new OrchidClient({ fetch });
    const operation = await client.runPipeline(
      "projects/demo/locations/us-central1",
      { pipeline: { actions: [{ imageUri: "bash" }] }, labels: { run: "1" } },
      { fields: "name,done" }
    );
    expect(operation.name).toBe(OPERATION.name);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toContain(
      "/v2beta/projects/demo/locations/us-central1/pipelines:run?fields=name%2Cdone"
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      pipeline: { actions: [{ imageUri: "bash" }] },
      labels: { run: "1" },
    });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json(OPERATION)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getOperation("projects/demo/operations/op-1")).resolves.toEqual(OPERATION);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listLocations("projects/demo").catch((err: unknown) => err);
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
    await expect(client.getOperation("projects/demo/operations/op-1")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations("projects/demo")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getOperation("projects/demo/operations/op-1", {}, { signal: controller.signal }))
      .rejects.toThrow("aborted");
  });

  test("blocks unsafe protocols, path traversal and missing path params", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v2beta/x")).toThrow("Unsupported protocol");
    const safe = new OrchidClient({ baseUrl: "https://example.test" });
    expect(() => safe.expandPath("/v2beta/{name}", { name: "../../etc/passwd" })).toThrow(
      "Path traversal blocked"
    );
    expect(() => safe.expandPath("/v2beta/{name}", {})).toThrow("Missing path parameter");
    expect(safe.expandPath("/v2beta/{name}", { name: "projects/demo" })).toBe("/v2beta/projects/demo");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get operation tool executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find(
      (entry) => entry.name === "lifesciences_projects_locations_operations_get"
    );
    if (!tool) {
      throw new Error("operations.get tool missing");
    }
    const result = await tool.handler({ name: "projects/demo/operations/op-1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(OPERATION);
    expect(calls[0]?.method).toBe("GET");
  });

  test("pipelines.run tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "denied" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("lifesciences_projects_locations_pipelines_run", {
      parent: "projects/demo/locations/us-central1",
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text.startsWith("validation:")).toBe(true);

    const failure = await server.callTool("lifesciences_projects_locations_pipelines_run", {
      parent: "projects/demo/locations/us-central1",
      pipeline: { actions: [{ imageUri: "bash" }] },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("cancel and list tools delegate to the matching endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith(":cancel") ? json({}) : json({ locations: [], nextPageToken: "t2" })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const cancelled = await server.callTool("lifesciences_projects_locations_operations_cancel", {
      name: "projects/demo/operations/op-1",
    });
    expect(cancelled.isError).toBeUndefined();
    const listed = await server.callTool("lifesciences_projects_locations_list", {
      name: "projects/demo",
      pageToken: "t1",
    });
    expect(JSON.parse(listed.content[0]?.text ?? "{}").nextPageToken).toBe("t2");
    expect(calls.map((call) => call.method)).toEqual(["POST", "GET"]);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("pageToken")).toBe("t1");
  });

  test("operations.list tool works and unknown tools return an error result", async () => {
    const { fetch } = mockFetch(() => json({ operations: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const listed = await server.callTool("lifesciences_projects_locations_operations_list", {
      name: "projects/demo",
      filter: "done:true",
    });
    expect(listed.isError).toBeUndefined();
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
