import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { RcraClient, RcraError, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, findTool, queryParamsSchema } from "../src/mcp";
import { ENDPOINT_ROWS } from "../src/endpoints/table";

interface Captured {
  readonly method: string;
  readonly pathname: string;
  readonly search: string;
  readonly contentType: string | null;
  readonly body: string;
}

const captured: Captured[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.method === "POST" ? await request.text() : "";
      captured.push({
        method: request.method,
        pathname: url.pathname,
        search: url.search,
        contentType: request.headers.get("content-type"),
        body,
      });
      if (url.pathname.endsWith("metadata")) {
        return Response.json({ Results: { Message: "Success", ResultColumns: [] } });
      }
      if (url.pathname.endsWith("get_qid")) {
        const qid = url.searchParams.get("qid");
        if (qid === "bad") {
          return new Response("boom", { status: 503, headers: { "content-type": "text/plain" } });
        }
        return Response.json({ Results: { Message: "Success", QueryID: qid ?? "1" } });
      }
      return Response.json({ Results: { Message: "Success", QueryRows: "0" } });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

describe("rcra sdk client", () => {
  test("GET request encodes query parameters and parses json", async () => {
    const client = createClient({ baseUrl });
    const response = await client.request("GET", "/rcra_rest_services.get_qid", {
      query: { qid: "245", pageno: 2, descending: "Y" },
    });
    expect(response.status).toBe(200);
    expect(response.ok).toBe(true);
    expect(response.json<{ Results: { QueryID: string } }>().Results.QueryID).toBe("245");
    const last = captured[captured.length - 1];
    expect(last?.method).toBe("GET");
    expect(last?.pathname).toBe("/rcra_rest_services.get_qid");
    expect(last?.search).toContain("qid=245");
    expect(last?.search).toContain("pageno=2");
  });

  test("POST request sends urlencoded form body instead of query string", async () => {
    const client = new RcraClient({ baseUrl });
    const response = await client.request("POST", "/rcra_rest_services.get_facilities", {
      body: { p_st: "VA", responseset: 50 },
    });
    expect(response.status).toBe(200);
    const last = captured[captured.length - 1];
    expect(last?.method).toBe("POST");
    expect(last?.search).toBe("");
    expect(last?.contentType).toContain("application/x-www-form-urlencoded");
    const form = new URLSearchParams(last?.body ?? "");
    expect(form.get("p_st")).toBe("VA");
    expect(form.get("responseset")).toBe("50");
  });

  test("call dispatches by operation id and surfaces http errors", async () => {
    const client = createClient({ baseUrl });
    const ok = await client.call("getQid", { query: { qid: "777" } });
    expect(ok.json<{ Results: { QueryID: string } }>().Results.QueryID).toBe("777");

    let failure: RcraError | undefined;
    try {
      await client.call("getQid", { query: { qid: "bad" } });
    } catch (error) {
      if (error instanceof RcraError) failure = error;
    }
    expect(failure).toBeDefined();
    expect(failure?.status).toBe(503);
    expect(failure?.body).toBe("boom");
  });

  test("call rejects unknown operation ids", async () => {
    const client = createClient({ baseUrl });
    let failure: RcraError | undefined;
    try {
      await client.call("doesNotExist");
    } catch (error) {
      if (error instanceof RcraError) failure = error;
    }
    expect(failure?.message).toContain("unknown operation");
  });

  test("abort signal cancels the in-flight request", async () => {
    const controller = new AbortController();
    controller.abort();
    const client = createClient({ baseUrl });
    let aborted = false;
    try {
      await client.request("GET", "/rcra_rest_services.metadata", { signal: controller.signal });
    } catch {
      aborted = true;
    }
    expect(aborted).toBe(true);
  });
});

describe("rcra mcp server", () => {
  test("tool handler executes the request and returns text content", async () => {
    const tool = findTool("rcra_rest_services_metadata_get");
    expect(tool).toBeDefined();
    const client = createClient({ baseUrl });
    const result = await tool?.handler({ output: "JSON" }, client);
    expect(result?.isError).toBe(false);
    expect(result?.content[0]?.text).toContain("GET /rcra_rest_services.metadata -> 200");
    const last = captured[captured.length - 1];
    expect(last?.search).toContain("output=JSON");
  });

  test("tool input schema validates parameters", () => {
    const parsed = queryParamsSchema.safeParse({ qid: "245", pageno: 1 });
    expect(parsed.success).toBe(true);
    const rejected = queryParamsSchema.safeParse({ unknownParameter: "x" });
    expect(rejected.success).toBe(false);
    const badType = queryParamsSchema.safeParse({ qid: { nested: true } });
    expect(badType.success).toBe(false);
  });

  test("every tool exposes a schema and handler for its endpoint", () => {
    expect(MCP_TOOLS.length).toBe(ENDPOINT_ROWS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.path.startsWith("/rcra_rest_services.")).toBe(true);
      expect(tool.method).toBe(tool.method.toUpperCase());
    }
  });

  test("sdk endpoint manifest covers every table row exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(16);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(16);
    for (const row of ENDPOINT_ROWS) {
      expect(keys.has(`${row.method} ${row.path}`)).toBe(true);
    }
  });
});
