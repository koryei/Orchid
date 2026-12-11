import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, pathParamNames } from "../src/client";
import { MCP_TOOLS, callTool, createMcpTools } from "../src/mcp";

interface Recorded {
  method: string;
  pathname: string;
  search: string;
  body: string;
  authorization: string | null;
  contentType: string | null;
}

const recorded: Recorded[] = [];
let flakyHits = 0;
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      const record: Recorded = {
        method: request.method,
        pathname: url.pathname,
        search: url.search,
        body: "",
        authorization: request.headers.get("authorization"),
        contentType: request.headers.get("content-type"),
      };
      recorded.push(record);
      if (url.pathname.endsWith("/flaky")) {
        flakyHits += 1;
        if (flakyHits === 1) {
          return new Response("busy", { status: 429, headers: { "Retry-After": "0" } });
        }
        return Response.json({ ok: true, hits: flakyHits });
      }
      if (url.pathname.endsWith("/broken")) {
        return new Response("boom", { status: 500 });
      }
      if (url.pathname.endsWith("/malformed")) {
        return new Response("{not json", { status: 200 });
      }
      return request.text().then((text) => {
        record.body = text;
        return Response.json({ pathname: url.pathname, search: url.search, method: request.method, received: text });
      });
    },
  });
  baseUrl = server.url.toString().replace(/\/$/, "");
});

afterAll(() => {
  server.stop(true);
});

function newClient(): OrchidClient {
  return new OrchidClient({ baseUrl, token: "test-token", maxRetries: 2, baseDelayMs: 1 });
}

function fillPath(path: string, value: string): Record<string, string> {
  const params: Record<string, string> = {};
  for (const name of pathParamNames(path)) {
    params[name] = value;
  }
  return params;
}

describe("SDK table", () => {
  test("exposes the documented operations as table rows", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(0);
    const project = SDK_ENDPOINTS.find((spec) => spec.operationId === "compute.projects.get");
    expect(project?.method).toBe("GET");
    expect(project?.path).toBe("/projects/{project}");
    expect(pathParamNames("/projects/{project}/zones/{zone}")).toEqual(["project", "zone"]);
    const ids = SDK_ENDPOINTS.map((spec) => spec.operationId);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("every endpoint has a matching MCP tool with a Zod schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const spec of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find((candidate) => candidate.name === spec.operationId);
      expect(tool?.method).toBe(spec.method);
      expect(tool?.path).toBe(spec.path);
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
      expect(typeof tool?.handler).toBe("function");
    }
  });
});

describe("SDK client", () => {
  test("GET substitutes path parameters and encodes query parameters", async () => {
    const client = newClient();
    recorded.length = 0;
    const result = await client.call<{ pathname: string; search: string }>("compute.projects.get", {
      pathParams: { project: "demo-project" },
      query: { maxResults: 5, alt: "json", ignored: undefined },
    });
    expect(result.pathname).toBe("/projects/demo-project");
    expect(result.search).toContain("maxResults=5");
    expect(result.search).toContain("alt=json");
    expect(result.search).not.toContain("ignored");
    expect(recorded[0]?.authorization).toBe("Bearer test-token");
  });

  test("POST forwards a JSON body with the right headers", async () => {
    const writable = SDK_ENDPOINTS.find((spec) => spec.method === "POST");
    expect(writable).toBeDefined();
    if (!writable) {
      return;
    }
    const client = newClient();
    recorded.length = 0;
    const result = await client.call<{ method: string; received: string }>(writable.operationId, {
      pathParams: fillPath(writable.path, "demo"),
      body: { name: "policy" },
    });
    expect(result.method).toBe("POST");
    expect(result.received).toBe(JSON.stringify({ name: "policy" }));
    expect(recorded[0]?.contentType).toContain("application/json");
  });

  test("retries a 429 response and then succeeds", async () => {
    const client = newClient();
    flakyHits = 0;
    const result = await client.call<{ ok: boolean; hits: number }>("compute.projects.get", {
      pathParams: { project: "flaky" },
    });
    expect(result.ok).toBe(true);
    expect(result.hits).toBe(2);
  });

  test("throws ApiError for a non-retryable failure and for malformed JSON", async () => {
    const client = newClient();
    await expect(
      client.call("compute.projects.get", { pathParams: { project: "broken" } })
    ).rejects.toBeInstanceOf(ApiError);
    await expect(
      client.call("compute.projects.get", { pathParams: { project: "malformed" } })
    ).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects path traversal and unknown operations", async () => {
    const client = newClient();
    expect(() => client.expandPath("/projects/{project}", { project: "../etc/passwd" })).toThrow();
    expect(() => client.expandPath("/projects/{project}", {})).toThrow();
    await expect(client.call("compute.does.notExist")).rejects.toThrow();
  });
});

describe("MCP tools", () => {
  test("handler executes through the SDK after schema validation", async () => {
    const tools = createMcpTools(newClient());
    const tool = tools.find((candidate) => candidate.name === "compute.projects.get");
    expect(tool).toBeDefined();
    const parsed = tool?.inputSchema.safeParse({ project: "mcp-project", query: { alt: "json" } });
    expect(parsed?.success).toBe(true);
    recorded.length = 0;
    const result = await tool?.handler({ project: "mcp-project", query: { alt: "json" } });
    expect(result).toEqual({ pathname: "/projects/mcp-project", search: "?alt=json", method: "GET", received: "" });
    expect(recorded[0]?.pathname).toBe("/projects/mcp-project");
  });

  test("schema rejects missing path parameters and unknown keys", async () => {
    const tool = MCP_TOOLS.find((candidate) => candidate.name === "compute.projects.get");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ project: "p", surprise: 1 }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ project: "p" }).success).toBe(true);
    await expect(callTool("compute.projects.get", {})).rejects.toThrow();
    await expect(callTool("compute.unknown.tool", {})).rejects.toThrow();
  });
});
