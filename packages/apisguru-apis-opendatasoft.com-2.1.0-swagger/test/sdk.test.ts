import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface CapturedRequest {
  method: string;
  pathname: string;
  search: URLSearchParams;
  body: string;
}

const captured: CapturedRequest[] = [];
let attempts = 0;
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (request: Request): Promise<Response> => {
      const url = new URL(request.url);
      const body = request.method === "PUT" ? await request.text() : "";
      captured.push({ method: request.method, pathname: url.pathname, search: url.searchParams, body });

      if (url.pathname.startsWith("/api/v2/flaky/")) {
        attempts += 1;
        if (attempts < 3) {
          return new Response("upstream unavailable", {
            status: 503,
            headers: { "Retry-After": "0" },
          });
        }
        return Response.json({ datasets: [], total_count: 0 });
      }
      if (url.pathname.startsWith("/api/v2/missing")) {
        return Response.json({ error: "not found" }, { status: 404 });
      }
      if (url.pathname.endsWith("/feedback")) {
        return Response.json({ status: "ok" }, { status: 201 });
      }
      if (url.pathname.endsWith("/records/rec-1")) {
        return Response.json({ id: "rec-1", fields: { city: "Paris" }, size: 12, timestamp: "2024-01-01T00:00:00Z" });
      }
      return Response.json({ links: [{ rel: "self", href: url.pathname }], path: url.pathname });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}/api/v2`;
});

afterAll(() => {
  server.stop(true);
});

function makeClient(): OrchidClient {
  return new OrchidClient({ baseUrl, apiKey: "test-key", baseDelayMs: 1, maxRetries: 2 });
}

describe("SDK_ENDPOINTS manifest", () => {
  test("declares the 36 operations of the OpenAPI document", () => {
    expect(SDK_ENDPOINTS.length).toBe(36);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /")).toBe(true);
    expect(keys.has("GET /pages/{slug}")).toBe(true);
    expect(keys.has("PUT /{source}/datasets/{dataset_id}/feedback")).toBe(true);
    expect(keys.has("GET /{source}/metadata_templates/{metadata_template_type}/{metadata_template_name}")).toBe(true);
  });
});

describe("OrchidClient HTTP behaviour", () => {
  test("getRoot hits GET / and returns the JSON payload", async () => {
    const client = makeClient();
    const result = await client.getRoot();
    expect(result).toEqual({ links: [{ rel: "self", href: "/api/v2/" }], path: "/api/v2/" });
    const last = captured[captured.length - 1];
    expect(last?.method).toBe("GET");
    expect(last?.pathname).toBe("/api/v2/");
    expect(last?.search.get("apikey")).toBe("test-key");
  });

  test("getDatasets repeats array query parameters and keeps scalars", async () => {
    const client = makeClient();
    await client.getDatasets({ source: "catalog" }, { where: ["city:Paris", "year:2024"], limit: 5, pretty: true });
    const last = captured[captured.length - 1];
    expect(last?.pathname).toBe("/api/v2/catalog/datasets");
    expect(last?.search.getAll("where")).toEqual(["city:Paris", "year:2024"]);
    expect(last?.search.get("limit")).toBe("5");
    expect(last?.search.get("pretty")).toBe("true");
  });

  test("getRecord encodes path parameters and returns a typed record", async () => {
    const client = makeClient();
    const record = await client.getRecord({ source: "catalog", dataset_id: "my dataset", record_id: "rec-1" });
    const last = captured[captured.length - 1];
    expect(last?.pathname).toBe("/api/v2/catalog/datasets/my%20dataset/records/rec-1");
    expect(record.id).toBe("rec-1");
    expect(record.fields).toEqual({ city: "Paris" });
  });

  test("sendDatasetFeedback issues a PUT with a JSON body", async () => {
    const client = makeClient();
    const result = await client.sendDatasetFeedback(
      { source: "catalog", dataset_id: "ds-1" },
      { comment: "typo", recordid: "rec-1", newValues: { city: "Lyon" } }
    );
    const last = captured[captured.length - 1];
    expect(last?.method).toBe("PUT");
    expect(last?.pathname).toBe("/api/v2/catalog/datasets/ds-1/feedback");
    expect(JSON.parse(last?.body ?? "{}")).toEqual({
      comment: "typo",
      recordid: "rec-1",
      newValues: { city: "Lyon" },
    });
    expect(result).toEqual({ status: "ok" });
  });

  test("retries 503 responses until the upstream succeeds", async () => {
    const client = new OrchidClient({ baseUrl: `${baseUrl}/flaky`, baseDelayMs: 1, maxRetries: 3 });
    const result = await client.getDatasets({ source: "catalog" });
    expect(attempts).toBe(3);
    expect(result).toEqual({ datasets: [], total_count: 0 });
  });

  test("throws ApiError with the upstream status on 404", async () => {
    const client = new OrchidClient({ baseUrl: `${baseUrl}/missing`, maxRetries: 0 });
    const error = await client.getDatasets({ source: "catalog" }).catch((reason: unknown) => reason);
    expect(error instanceof ApiError).toBe(true);
    expect((error as ApiError).status).toBe(404);
  });

  test("rejects missing path parameters before any request", () => {
    const client = makeClient();
    const before = captured.length;
    expect(() => client.buildUrl("/pages/{slug}", {})).toThrow("Missing path parameter: slug");
    expect(captured.length).toBe(before);
  });

  test("blocks cross-origin path traversal in path values", () => {
    const client = makeClient();
    const url = client.buildUrl("/pages/{slug}", { slug: "../../evil" });
    expect(url.origin).toBe(`http://127.0.0.1:${server.port}`);
    expect(url.pathname).toBe("/api/v2/pages/..%2F..%2Fevil");
  });
});

describe("MCP tool catalogue", () => {
  test("exposes one Zod-validated tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.length).toBe(36);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("get_records handler calls the SDK with validated input", async () => {
    const mcpServer = createMcpServer(makeClient());
    const tool = MCP_TOOLS.find((entry) => entry.name === "get_records");
    expect(tool).toBeDefined();
    const result = await mcpServer.callTool("get_records", {
      path: { source: "catalog", dataset_id: "ds-1" },
      query: { where: "city:Paris", limit: 2 },
    });
    expect(result.isError).toBeUndefined();
    const last = captured[captured.length - 1];
    expect(last?.pathname).toBe("/api/v2/catalog/datasets/ds-1/records");
    expect(last?.search.get("where")).toBe("city:Paris");
    expect(last?.search.get("limit")).toBe("2");
  });

  test("rejects invalid tool input through the Zod schema", async () => {
    const mcpServer = createMcpServer(makeClient());
    const result = await mcpServer.callTool("get_dataset", { path: { source: "unknown-source" } });
    expect(result.isError).toBe(true);
    const tool = MCP_TOOLS.find((entry) => entry.name === "get_dataset");
    expect(tool?.inputSchema.safeParse({ path: { source: "unknown-source" } }).success).toBe(false);
  });

  test("returns an error result for an unknown tool name", async () => {
    const mcpServer = createMcpServer(makeClient());
    const result = await mcpServer.callTool("nope", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: nope");
  });
});
