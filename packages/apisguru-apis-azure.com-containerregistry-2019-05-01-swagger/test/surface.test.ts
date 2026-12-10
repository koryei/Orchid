import { describe, expect, test } from "bun:test";
import { ApiError, MCP_SERVER, MCP_TOOLS, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/index";

describe("package surface", () => {
  test("index re-exports the client and the MCP catalogue", () => {
    expect(typeof OrchidClient).toBe("function");
    expect(typeof createClient).toBe("function");
    expect(SDK_ENDPOINTS).toHaveLength(25);
    expect(MCP_TOOLS).toHaveLength(25);
    expect(MCP_SERVER.tools).toHaveLength(25);
    expect(MCP_SERVER.name).toBe("apisguru-apis-azure.com-containerregistry-2019-05-01-swagger");
  });

  test("SDK_ENDPOINTS and MCP_TOOLS agree on every method/path pair", () => {
    const sdk = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    const mcp = new Set(MCP_TOOLS.map((tool) => `${tool.method.toUpperCase()} ${tool.path}`));
    expect([...mcp].sort()).toEqual([...sdk].sort());
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find((entry) => entry.operationId === endpoint.operationId);
      expect(tool?.path).toBe(endpoint.path);
    }
  });

  test("ApiError carries status and body", () => {
    const error = new ApiError("HTTP 404", 404, { message: "missing" });
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe("ApiError");
    expect(error.status).toBe(404);
    expect(error.body).toEqual({ message: "missing" });
  });

  test("non-JSON error bodies are preserved as text", async () => {
    const fetchImpl = async (): Promise<Response> => new Response("gateway timeout", { status: 504 });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
      expect(error.body).toBe("gateway timeout");
    }
  });

  test("per-call apiVersion overrides the client default", async () => {
    let seen = "";
    const fetchImpl = async (input: string | URL | Request): Promise<Response> => {
      seen = String(input);
      return new Response(JSON.stringify({ value: [] }), { status: 200 });
    };
    const client = new OrchidClient({ fetch: fetchImpl });
    await client.operationsList({ apiVersion: "2025-01-01" });
    expect(new URL(seen).searchParams.get("api-version")).toBe("2025-01-01");
  });

  test("timeouts abort the request", async () => {
    const fetchImpl = (_input: string | URL | Request, init?: RequestInit): Promise<Response> =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timeout")));
      });
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("timeout");
  });
});
