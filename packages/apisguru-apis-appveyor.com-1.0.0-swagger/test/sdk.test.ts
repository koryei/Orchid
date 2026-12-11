import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { MCP_TOOLS, MCP_TOOL_MAP, callTool } from "../src/mcp";
import { SDK_ENDPOINTS, OrchidApiError, createClient } from "../src/client";
import type { OperationFn, OrchidOperations } from "../src/client";
import { ENDPOINTS } from "../src/endpoints/index";

interface Recorded {
  method: string;
  path: string;
  query: string;
  auth: string | null;
  body: string;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let flakyHits = 0;

function op(api: OrchidOperations, name: string): OperationFn {
  const fn = api[name];
  if (!fn) throw new Error(`missing operation ${name}`);
  return fn;
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(req) {
      const url = new URL(req.url);
      const body = req.method === "GET" || req.method === "DELETE" ? "" : await req.text();
      recorded.push({
        method: req.method,
        path: url.pathname,
        query: url.search,
        auth: req.headers.get("authorization"),
        body,
      });
      if (url.pathname === "/flaky") {
        flakyHits += 1;
        if (flakyHits === 1) {
          return new Response(JSON.stringify({ message: "slow down" }), {
            status: 429,
            headers: { "content-type": "application/json", "retry-after": "0" },
          });
        }
        return Response.json({ ok: true });
      }
      if (url.pathname === "/missing") {
        return new Response(JSON.stringify({ message: "not found" }), {
          status: 404,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.pathname === "/empty") return new Response(null, { status: 204 });
      return Response.json({ echo: req.method, path: url.pathname, query: url.search });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

describe("SDK_ENDPOINTS", () => {
  test("matches the endpoint table exactly", () => {
    expect(SDK_ENDPOINTS.length).toBe(ENDPOINTS.length);
    expect(SDK_ENDPOINTS.length).toBe(53);
    for (const row of ENDPOINTS) {
      expect(SDK_ENDPOINTS.some((e) => e.method === row.method && e.path === row.path)).toBe(true);
    }
  });
});

describe("OrchidClient", () => {
  test("performs a GET request with path params and query", async () => {
    const api = createClient({ baseUrl, token: "secret-token" });
    const result = await op(api, "getBuildArtifacts")({
      pathParams: { jobId: "job 1" },
      query: { all: true },
    });
    expect(result.status).toBe(200);
    expect(result.data).toEqual({ echo: "GET", path: "/buildjobs/job%201/artifacts", query: "?all=true" });
    const last = recorded[recorded.length - 1];
    expect(last?.auth).toBe("Bearer secret-token");
  });

  test("sends a JSON body for POST operations", async () => {
    const api = createClient({ baseUrl });
    const result = await op(api, "startBuild")({ body: { accountName: "acct", projectSlug: "proj" } });
    expect(result.data).toEqual({ echo: "POST", path: "/builds", query: "" });
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("POST");
    expect(last?.body).toBe(JSON.stringify({ accountName: "acct", projectSlug: "proj" }));
  });

  test("retries a 429 response honoring Retry-After", async () => {
    const api = createClient({ baseUrl });
    const result = await api.request("GET", "/flaky");
    expect(result.data).toEqual({ ok: true });
    expect(flakyHits).toBe(2);
  });

  test("throws OrchidApiError on a non-ok response", async () => {
    const api = createClient({ baseUrl });
    expect.assertions(2);
    try {
      await api.request("GET", "/missing");
    } catch (error) {
      expect(error).toBeInstanceOf(OrchidApiError);
      expect((error as OrchidApiError).status).toBe(404);
    }
  });

  test("returns undefined data for 204 responses", async () => {
    const api = createClient({ baseUrl });
    const result = await api.request("DELETE", "/empty");
    expect(result.status).toBe(204);
    expect(result.data).toBeUndefined();
  });
});

describe("MCP_TOOLS", () => {
  test("exposes one tool per endpoint with a real Zod schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.method).toBe(tool.method.toUpperCase());
    }
  });

  test("generates path parameter fields from the path template", () => {
    const tool = MCP_TOOL_MAP["getProjectBuildByVersion"];
    expect(tool).toBeDefined();
    const parsed = tool?.inputSchema.safeParse({
      accountName: "acct",
      projectSlug: "proj",
      buildVersion: "1.0.7",
    });
    expect(parsed?.success).toBe(true);
    const missing = tool?.inputSchema.safeParse({ accountName: "acct" });
    expect(missing?.success).toBe(false);
  });

  test("rejects unknown tool names", async () => {
    expect.assertions(1);
    try {
      await callTool("doesNotExist", {});
    } catch (error) {
      expect((error as Error).message).toContain("unknown MCP tool");
    }
  });
});
