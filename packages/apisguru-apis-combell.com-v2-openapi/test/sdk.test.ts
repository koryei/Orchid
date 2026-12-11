import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createClient, SDK_ENDPOINTS } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { ENDPOINT_TABLE } from "../src/endpoints/index";

interface Captured {
  method: string;
  path: string;
  query: string;
  body: string;
}

const captured: Captured[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(req) {
      const url = new URL(req.url);
      const body = await req.text();
      captured.push({ method: req.method, path: url.pathname, query: url.search, body });
      if (url.pathname === "/v2/accounts" && req.method === "GET") {
        return Response.json([{ id: 1, identifier: "example.be", servicepack_id: 7 }]);
      }
      if (url.pathname === "/v2/accounts" && req.method === "POST") {
        return new Response(null, { status: 202 });
      }
      if (url.pathname === "/v2/sslcertificates/abc") {
        return Response.json({ common_name: "example.be", sha1_fingerprint: "abc" });
      }
      if (url.pathname === "/v2/servicepacks") {
        return Response.json([{ id: 3, name: "Linux hosting" }]);
      }
      if (url.pathname === "/v2/domains/missing.be") {
        return Response.json({ error_code: "notFound", error_text: "missing" }, { status: 404 });
      }
      return new Response("", { status: 204 });
    },
  });
  baseUrl = `http://localhost:${server.port}/v2`;
});

afterAll(() => {
  server.stop(true);
});

describe("Orchid Combell SDK", () => {
  test("exposes one SDK endpoint per OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(ENDPOINT_TABLE.length);
    expect(SDK_ENDPOINTS.length).toBe(75);
    const unique = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(unique.size).toBe(75);
  });

  test("GET collection returns parsed JSON", async () => {
    const client = createClient({ baseUrl });
    const response = await client.methods["GetAccounts"]?.({}, { query: { take: 10 } });
    expect(response?.status).toBe(200);
    expect(response?.data).toEqual([{ id: 1, identifier: "example.be", servicepack_id: 7 }]);
    const last = captured[captured.length - 1];
    expect(last?.method).toBe("GET");
    expect(last?.path).toBe("/v2/accounts");
    expect(last?.query).toBe("?take=10");
  });

  test("POST sends a JSON body and accepts an empty response", async () => {
    const client = createClient({ baseUrl });
    const response = await client.call("CreateAccount", {}, { body: { identifier: "example.be", servicepack_id: 7 } });
    expect(response.status).toBe(202);
    expect(response.data).toBeNull();
    const last = captured[captured.length - 1];
    expect(last?.method).toBe("POST");
    expect(JSON.parse(last?.body ?? "{}")).toEqual({ identifier: "example.be", servicepack_id: 7 });
  });

  test("path parameters are encoded into the URL", async () => {
    const client = createClient({ baseUrl });
    const response = await client.methods["GetSslCertificate"]?.({ sha1Fingerprint: "abc" });
    expect(response?.status).toBe(200);
    expect(captured[captured.length - 1]?.path).toBe("/v2/sslcertificates/abc");
  });

  test("non-2xx responses raise OrchidApiError with status and body", async () => {
    const client = createClient({ baseUrl });
    let status = 0;
    try {
      await client.methods["GetDomain"]?.({ domainName: "missing.be" });
    } catch (error) {
      status = (error as { status: number }).status;
    }
    expect(status).toBe(404);
  });

  test("unknown operation ids are rejected", () => {
    const client = createClient({ baseUrl });
    expect(() => client.call("DoesNotExist")).toThrow();
  });

  test("MCP tools mirror every endpoint with a real schema and handler", () => {
    const mcp = createMcpServer({ baseUrl });
    expect(mcp.tools.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of mcp.tools) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("MCP tool schema requires declared path parameters", () => {
    const mcp = createMcpServer({ baseUrl });
    const tool = mcp.tools.find((candidate) => candidate.operationId === "GetMailZone");
    expect(tool).toBeDefined();
    const parsed = tool?.inputSchema.safeParse({});
    expect(parsed?.success).toBe(false);
    const valid = tool?.inputSchema.safeParse({ domainName: "example.be" });
    expect(valid?.success).toBe(true);
  });

  test("MCP tool handler performs the HTTP call", async () => {
    const mcp = createMcpServer({ baseUrl });
    const result = await mcp.callTool("Servicepacks_servicepacks", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("Linux hosting");
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      status: 200,
      data: [{ id: 3, name: "Linux hosting" }],
    });
  });

  test("MCP tool handler reports errors for failed requests", async () => {
    const mcp = createMcpServer({ baseUrl });
    const tool = mcp.tools.find((candidate) => candidate.operationId === "GetDomain");
    expect(tool).toBeDefined();
    const result = await tool?.handler({ domainName: "missing.be" });
    expect(result?.isError).toBe(true);
    const unknown = await mcp.callTool("nope", {});
    expect(unknown.isError).toBe(true);
  });
});
