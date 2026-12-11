import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  GuardDutyApiError,
  GuardDutyClient,
  SDK_ENDPOINTS,
  endpointFor,
  fillPath,
  pathParams,
} from "../src/client";
import { MCP_TOOLS, createTools, findTool, schemaForPath } from "../src/mcp";
import { ENDPOINT_TABLE } from "../src/endpoints/table";

interface CapturedRequest {
  method: string;
  path: string;
  search: string;
  contentType: string | null;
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
      const body = request.method === "GET" || request.method === "DELETE" ? "" : await request.text();
      captured.push({
        method: request.method,
        path: url.pathname,
        search: url.search,
        contentType: request.headers.get("content-type"),
        body,
      });

      if (url.pathname === "/detector/retry-me") {
        attempts += 1;
        if (attempts === 1) {
          return new Response(JSON.stringify({ message: "slow down" }), {
            status: 429,
            headers: { "Retry-After": "0", "Content-Type": "application/json" },
          });
        }
        return Response.json({ Status: "ENABLED" });
      }

      if (url.pathname === "/detector/broken") {
        return new Response(JSON.stringify({ message: "boom" }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }

      if (url.pathname === "/detector") {
        return Response.json({ DetectorIds: ["d-1", "d-2"], NextToken: "n-1" });
      }

      return Response.json({ ok: true, path: url.pathname });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function makeClient(): GuardDutyClient {
  return new GuardDutyClient({ baseUrl, maxRetries: 2, timeoutMs: 2_000 });
}

describe("endpoint table", () => {
  test("SDK_ENDPOINTS mirrors the table and has no duplicates", () => {
    expect(SDK_ENDPOINTS.length).toBe(ENDPOINT_TABLE.length);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.some((endpoint) => endpoint.operationId === "CreateDetector")).toBe(true);
  });

  test("path parameters are extracted and substituted", () => {
    expect(pathParams("/detector/{detectorId}/ipset/{ipSetId}")).toEqual(["detectorId", "ipSetId"]);
    expect(fillPath("/detector/{detectorId}", { detectorId: "d 1" })).toBe("/detector/d%201");
    expect(() => fillPath("/detector/{detectorId}", {})).toThrow();
    expect(endpointFor("ListDetectors")?.[0]).toBe("GET");
    expect(endpointFor("missing-operation")).toBeUndefined();
  });
});

describe("sdk client", () => {
  test("GET request sends query parameters and parses JSON", async () => {
    captured.length = 0;
    const client = makeClient();
    const result = await client.invoke<{ DetectorIds: string[] }>("ListDetectors", {}, {
      query: { maxResults: 50, nextToken: "abc" },
    });
    expect(result.DetectorIds).toEqual(["d-1", "d-2"]);
    const sent = captured[0];
    expect(sent?.method).toBe("GET");
    expect(sent?.path).toBe("/detector");
    expect(sent?.search).toBe("?maxResults=50&nextToken=abc");
  });

  test("POST request serialises the JSON body and path parameters", async () => {
    captured.length = 0;
    const client = makeClient();
    await client.request("POST", "/detector/{detectorId}/findings/archive", { detectorId: "d-9" }, {
      body: { findingIds: ["f-1", "f-2"] },
    });
    const sent = captured[0];
    expect(sent?.method).toBe("POST");
    expect(sent?.path).toBe("/detector/d-9/findings/archive");
    expect(sent?.contentType).toBe("application/json");
    expect(JSON.parse(sent?.body ?? "{}")).toEqual({ findingIds: ["f-1", "f-2"] });
  });

  test("retries a 429 response and then succeeds", async () => {
    attempts = 0;
    const client = makeClient();
    const result = await client.request<{ Status: string }>("GET", "/detector/retry-me");
    expect(result.Status).toBe("ENABLED");
    expect(attempts).toBe(2);
  });

  test("throws a typed error for a non-retryable failure", async () => {
    const client = makeClient();
    let caught: unknown;
    try {
      await client.request("GET", "/detector/broken");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(GuardDutyApiError);
    expect((caught as GuardDutyApiError).status).toBe(400);
  });

  test("rejects an unknown operation id", () => {
    const client = makeClient();
    expect(() => client.invoke("Nope")).toThrow();
  });
});

describe("mcp tools", () => {
  test("every tool has a safeParse schema and a handler", () => {
    expect(MCP_TOOLS.length).toBe(ENDPOINT_TABLE.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.method.length).toBeGreaterThan(0);
      expect(tool.path.startsWith("/")).toBe(true);
    }
  });

  test("generated schema requires path parameters", () => {
    const schema = schemaForPath("/detector/{detectorId}/filter/{filterName}");
    expect(schema.safeParse({ filterName: "f" }).success).toBe(false);
    const parsed = schema.safeParse({ detectorId: "d-1", filterName: "f-1", query: { maxResults: "5" } });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.params).toEqual({ detectorId: "d-1", filterName: "f-1" });
      expect(parsed.data.query).toEqual({ maxResults: "5" });
    }
  });

  test("handler executes the underlying SDK request", async () => {
    captured.length = 0;
    const client = makeClient();
    const tools = createTools(client);
    const tool = findTool(tools, "GetDetector");
    expect(tool).toBeDefined();
    const parsed = tool?.inputSchema.safeParse({ detectorId: "d-42" });
    expect(parsed?.success).toBe(true);
    if (tool !== undefined && parsed !== undefined && parsed.success) {
      const result = await tool.handler(parsed.data);
      expect(result).toEqual({ ok: true, path: "/detector/d-42" });
    }
    expect(captured[0]?.path).toBe("/detector/d-42");
  });

  test("untag resource keeps the tagKeys query and fragment path", async () => {
    captured.length = 0;
    const client = makeClient();
    await client.request(
      "DELETE",
      "/tags/{resourceArn}#tagKeys",
      { resourceArn: "arn:aws:guardduty:us-east-1:1:detector/abc" },
      { query: { tagKeys: "env" } }
    );
    const sent = captured[0];
    expect(sent?.method).toBe("DELETE");
    expect(sent?.path).toBe("/tags/arn%3Aaws%3Aguardduty%3Aus-east-1%3A1%3Adetector%2Fabc");
    expect(sent?.search).toBe("?tagKeys=env");
  });
});
