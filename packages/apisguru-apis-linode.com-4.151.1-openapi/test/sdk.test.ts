import { afterAll, describe, expect, test } from "bun:test";
import { ApiError, LinodeClient, SDK_ENDPOINTS, buildQuery, fillPath } from "../src/client";
import { MCP_TOOLS, findTool } from "../src/mcp";

interface SeenRequest {
  method: string;
  path: string;
  search: string;
  auth: string | null;
  body: string;
}

const seen: SeenRequest[] = [];

const server = Bun.serve({
  port: 0,
  async fetch(req) {
    const url = new URL(req.url);
    const method = req.method;
    const body = method === "GET" || method === "DELETE" ? "" : await req.text();
    seen.push({
      method,
      path: url.pathname,
      search: url.search,
      auth: req.headers.get("authorization"),
      body,
    });

    if (url.pathname === "/account" && method === "GET") {
      return Response.json({ email: "john.smith@linode.com", balance: 200 });
    }
    if (url.pathname === "/account" && method === "PUT") {
      return Response.json({ email: "updated@linode.com", balance: 200 });
    }
    if (url.pathname === "/account/events") {
      return Response.json({ data: [{ id: 123, action: "ticket_create" }], page: 1, pages: 1, results: 1 });
    }
    if (url.pathname === "/linode/instances/123") {
      return Response.json({ id: 123, label: "linode123", region: "us-east", status: "running" });
    }
    if (url.pathname === "/broken/rate-limit") {
      return Response.json({ errors: [{ reason: "Too many requests" }] }, { status: 429 });
    }
    return Response.json({ errors: [{ reason: "Not found" }] }, { status: 404 });
  },
});

afterAll(() => {
  server.stop(true);
});

const baseUrl = `http://127.0.0.1:${server.port}`;

describe("LinodeClient", () => {
  test("GET /account returns typed payload and sends bearer token", async () => {
    const client = new LinodeClient({ baseUrl, token: "test-token" });
    const result = await client.call<{ email: string }>("get", "/account");
    expect(result.status).toBe(200);
    expect(result.data.email).toBe("john.smith@linode.com");
    expect(seen.at(-1)?.auth).toBe("Bearer test-token");
  });

  test("PUT /account forwards a JSON body", async () => {
    const client = new LinodeClient({ baseUrl });
    const result = await client.call<{ email: string }>("put", "/account", {
      body: { email: "updated@linode.com" },
    });
    expect(result.data.email).toBe("updated@linode.com");
    expect(JSON.parse(seen.at(-1)?.body ?? "{}")).toEqual({ email: "updated@linode.com" });
  });

  test("path parameters are interpolated and query strings are appended", async () => {
    const client = new LinodeClient({ baseUrl });
    const result = await client.call<{ id: number }>("get", "/linode/instances/{linodeId}", {
      pathParams: { linodeId: 123 },
      query: { page: 2, page_size: 25 },
    });
    expect(result.data.id).toBe(123);
    const last = seen.at(-1);
    expect(last?.path).toBe("/linode/instances/123");
    expect(last?.search).toBe("?page=2&page_size=25");
  });

  test("non-2xx responses raise ApiError with status and payload", async () => {
    const client = new LinodeClient({ baseUrl });
    let caught: unknown = null;
    try {
      await client.request("get", "/broken/rate-limit");
    } catch (error) {
      caught = error;
    }
    expect(caught instanceof ApiError).toBe(true);
    if (caught instanceof ApiError) {
      expect(caught.status).toBe(429);
      expect(caught.payload).toEqual({ errors: [{ reason: "Too many requests" }] });
    }
  });

  test("unknown endpoints are rejected before any request is made", () => {
    const client = new LinodeClient({ baseUrl });
    expect(() => client.call("get", "/not/a/real/path")).toThrow("Unknown endpoint");
  });
});

describe("MCP tools", () => {
  test("every endpoint is exposed as a tool with a Zod schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("path parameters become required schema fields", () => {
    const tool = findTool("getLinodeInstance");
    expect(tool).toBeDefined();
    const parsed = tool?.inputSchema.safeParse({ linodeId: 123 });
    expect(parsed?.success).toBe(true);
    const rejected = tool?.inputSchema.safeParse({});
    expect(rejected?.success).toBe(false);
  });

  test("tool handler executes against the mock server", async () => {
    const tool = findTool("getEvents");
    expect(tool).toBeDefined();
    const client = new LinodeClient({ baseUrl });
    const output = (await tool?.handler({}, { client })) as { status: number; data: { results: number } };
    expect(output.status).toBe(200);
    expect(output.data.results).toBe(1);
  });
});

describe("helpers", () => {
  test("fillPath encodes values and buildQuery skips nullish entries", () => {
    expect(fillPath("/tags/{label}", { label: "example tag" })).toBe("/tags/example%20tag");
    expect(buildQuery({ page: 1, marker: undefined, prefix: null, filter: "a b" })).toBe(
      "?page=1&filter=a+b",
    );
  });
});
