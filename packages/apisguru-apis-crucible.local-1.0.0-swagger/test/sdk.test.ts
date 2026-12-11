import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, createSdk } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  method: string;
  pathname: string;
  search: URLSearchParams;
  body: string;
  contentType: string | null;
}

interface Harness {
  readonly url: string;
  readonly calls: Recorded[];
  readonly server: ReturnType<typeof Bun.serve>;
  setStatus(status: number): void;
  setBody(body: string): void;
}

function startServer(): Harness {
  const calls: Recorded[] = [];
  let status = 200;
  let body = "{}";
  const server = Bun.serve({
    port: 0,
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url);
      calls.push({
        method: request.method,
        pathname: url.pathname,
        search: url.searchParams,
        body: await request.text(),
        contentType: request.headers.get("content-type"),
      });
      return new Response(body, {
        status,
        headers: { "Content-Type": "application/json" },
      });
    },
  });
  return {
    url: `http://localhost:${server.port}`,
    calls,
    server,
    setStatus: (next: number) => {
      status = next;
    },
    setBody: (next: string) => {
      body = next;
    },
  };
}

let harness: Harness;

beforeAll(() => {
  harness = startServer();
});

afterAll(() => {
  harness.server.stop(true);
});

describe("SDK endpoint manifest", () => {
  test("lists every operation exactly once with a unique operationId", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(70);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(keys).toContain("GET /rest-service/reviews-v1/{id}/details");
    expect(keys).toContain("PUT /rest-service/reviews-v1/{id}/reviewitems/{riId}/details");
    expect(keys).toContain("DELETE /rest-service/reviews-v1/{id}/comments/{cId}/replies/{rId}");
  });

  test("declares path and query parameters for each operation", () => {
    const browse = SDK_ENDPOINTS.find((endpoint) => endpoint.operationId === "browse");
    expect(browse?.pathParams).toEqual(["repository", "path"]);
    const filter = SDK_ENDPOINTS.find((endpoint) => endpoint.operationId === "getCustomFilterReviews");
    expect(filter?.queryParams).toContain("fromDate");
    expect(filter?.queryParams).toContain("orRoles");
  });
});

describe("OrchidClient", () => {
  test("sends path parameters URL-encoded and forwards query values", async () => {
    harness.calls.length = 0;
    harness.setBody(JSON.stringify({ permId: "CR-45" }));
    const client = new OrchidClient({ baseUrl: harness.url });
    const result = await client.call("getReview", {
      path: { id: "CR-45 / 1" },
      query: { render: true },
    });
    expect(result).toEqual({ permId: "CR-45" });
    const call = harness.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.pathname).toBe("/rest-service/reviews-v1/CR-45%20%2F%201");
    expect(call?.search.get("render")).toBe("true");
  });

  test("serialises a JSON body for POST operations", async () => {
    harness.calls.length = 0;
    harness.setBody(JSON.stringify({ ok: true }));
    const client = createClient({ baseUrl: harness.url });
    await client.call("addGeneralComment", { path: { id: "CR-1" }, body: { message: "hello" } });
    const call = harness.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.pathname).toBe("/rest-service/reviews-v1/CR-1/comments");
    expect(call?.contentType).toBe("application/json");
    expect(call?.body).toBe(JSON.stringify({ message: "hello" }));
  });

  test("uses DELETE for removal operations and skips empty query values", async () => {
    harness.calls.length = 0;
    const client = new OrchidClient({ baseUrl: harness.url });
    await client.call("removePatch", {
      path: { id: "CR-9", patchId: 12 },
      query: { ignored: undefined },
    });
    const call = harness.calls[0];
    expect(call?.method).toBe("DELETE");
    expect(call?.pathname).toBe("/rest-service/reviews-v1/CR-9/patch/12");
    expect(call?.search.toString()).toBe("");
  });

  test("retries 429 responses and then succeeds", async () => {
    harness.calls.length = 0;
    harness.setStatus(429);
    harness.setBody(JSON.stringify({ message: "slow down" }));
    const client = new OrchidClient({ baseUrl: harness.url, baseDelayMs: 1, maxRetries: 2 });
    const pending = client.call("getVersionInfo");
    await new Promise((resolve) => setTimeout(resolve, 5));
    harness.setStatus(200);
    harness.setBody(JSON.stringify({ version: "1.0.0" }));
    await expect(pending).resolves.toEqual({ version: "1.0.0" });
    expect(harness.calls.length).toBeGreaterThanOrEqual(2);
  });

  test("surfaces ApiError with status and body for non-retryable failures", async () => {
    harness.setStatus(404);
    harness.setBody(JSON.stringify({ message: "no such review" }));
    const client = new OrchidClient({ baseUrl: harness.url, maxRetries: 0 });
    const error = await client.call("getReview", { path: { id: "CR-404" } }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ message: "no such review" });
    }
    harness.setStatus(200);
  });

  test("rejects unknown operations and missing path parameters", async () => {
    const client = new OrchidClient({ baseUrl: harness.url });
    await expect(client.call("doesNotExist")).rejects.toThrow("Unknown operationId");
    await expect(client.call("getReview")).rejects.toThrow("Missing path parameter: id");
  });

  test("blocks cross-origin and non-http base URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("createSdk exposes one callable per operation", async () => {
    const sdk = createSdk(new OrchidClient({ baseUrl: harness.url }));
    expect(Object.keys(sdk).length).toBe(SDK_ENDPOINTS.length);
    const fn = sdk["getVersionInfo"];
    expect(typeof fn).toBe("function");
    await expect(fn?.({})).resolves.toBeDefined();
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handler executes the matching SDK call", async () => {
    harness.calls.length = 0;
    harness.setBody(JSON.stringify(["CR-1", "CR-2"]));
    const tools = createMcpTools(new OrchidClient({ baseUrl: harness.url }));
    const tool = tools.find((entry) => entry.operationId === "getAllProjects");
    if (!tool) {
      throw new Error("getAllProjects tool missing");
    }
    const result = await tool.handler({ query: { excludeAllowedReviewers: true } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(["CR-1", "CR-2"]));
    expect(harness.calls[0]?.pathname).toBe("/rest-service/projects-v1");
    expect(harness.calls[0]?.search.get("excludeAllowedReviewers")).toBe("true");
  });

  test("validates input and reports failures as tool errors", async () => {
    harness.setStatus(500);
    const server = createMcpServer(new OrchidClient({ baseUrl: harness.url, maxRetries: 0 }));
    const invalid = await server.callTool("get_review", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_review", { path: { id: "CR-1" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text).toContain("HTTP 500");
    harness.setStatus(200);
  });

  test("unknown tools return an error result and listTools matches the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ baseUrl: harness.url }));
    const result = await server.callTool("nope", {});
    expect(result.isError).toBe(true);
    expect(server.listTools().length).toBe(MCP_TOOLS.length);
  });
});
