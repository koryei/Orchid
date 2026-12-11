import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, fillPath } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  readonly method: string;
  readonly pathname: string;
  readonly search: string;
  readonly authorization: string | null;
  readonly accept: string | null;
}

const recorded: Recorded[] = [];
const throttleHits = new Map<string, number>();

let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

/** Extract `{serviceName}` from the Azure Resource Manager path. */
function serviceOf(pathname: string): string {
  const match = /\/service\/([^/]+)\/allPolicies$/.exec(pathname);
  return match?.[1] ?? "";
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(request: Request): Response {
      const url = new URL(request.url);
      recorded.push({
        method: request.method,
        pathname: url.pathname,
        search: url.search,
        authorization: request.headers.get("authorization"),
        accept: request.headers.get("accept"),
      });
      const jsonHeaders = { "Content-Type": "application/json" };
      if (!url.pathname.endsWith("/allPolicies")) {
        return Response.json({ message: "not found" }, { status: 404, headers: jsonHeaders });
      }
      const service = serviceOf(url.pathname);
      if (service === "throttle") {
        const hits = (throttleHits.get(service) ?? 0) + 1;
        throttleHits.set(service, hits);
        if (hits === 1) {
          return Response.json({ message: "throttled" }, { status: 429, headers: { "Retry-After": "0" } });
        }
      }
      if (service === "broken") {
        return Response.json({ message: "boom" }, { status: 503, headers: jsonHeaders });
      }
      if (service === "malformed") {
        return new Response("{not-json", { status: 200, headers: jsonHeaders });
      }
      if (service === "unauthorized") {
        return Response.json({ error: { code: "Unauthorized" } }, { status: 401, headers: jsonHeaders });
      }
      if (url.searchParams.get("page") === "2") {
        return Response.json({ value: [{ id: "/policy/second" }] }, { headers: jsonHeaders });
      }
      return Response.json(
        {
          value: [{ id: "/policy/global", name: "policy" }],
          nextLink: `${baseUrl}${url.pathname}?api-version=2023-05-01-preview&page=2`,
        },
        { headers: jsonHeaders }
      );
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function clientWith(extra: { maxRetries?: number; bearerToken?: string } = {}): OrchidClient {
  return createClient({ baseUrl, maxRetries: 2, baseDelayMs: 1, ...extra });
}

const base = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" } as const;

function hitsFor(service: string, from: number): number {
  return recorded.slice(from).filter((entry) => serviceOf(entry.pathname) === service).length;
}

describe("endpoint manifest", () => {
  test("covers the single OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(1);
    expect(SDK_ENDPOINTS[0]?.method).toBe("GET");
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("AllPolicies_ListByService");
    expect(SDK_ENDPOINTS[0]?.path).toBe(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/allPolicies"
    );
  });
});

describe("OrchidClient against a local mock server", () => {
  test("allPoliciesListByService builds the Azure path, api-version and auth header", async () => {
    const client = clientWith({ bearerToken: "token-123" });
    const result = await client.allPoliciesListByService(base);
    expect(result.value?.[0]?.id).toBe("/policy/global");
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("GET");
    expect(last?.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/allPolicies"
    );
    expect(last?.search).toContain("api-version=2023-05-01-preview");
    expect(last?.authorization).toBe("Bearer token-123");
    expect(last?.accept).toBe("application/json");
  });

  test("retries a 429 response honouring Retry-After before succeeding", async () => {
    const from = recorded.length;
    const result = await clientWith().allPoliciesListByService({ ...base, serviceName: "throttle" });
    expect(result.value?.[0]?.id).toBe("/policy/global");
    expect(hitsFor("throttle", from)).toBe(2);
  });

  test("follows nextLink pagination and returns every entry", async () => {
    const all = await clientWith().allPoliciesListAll(base);
    expect(all.map((entry) => entry.id)).toEqual(["/policy/global", "/policy/second"]);
    const last = recorded[recorded.length - 1];
    expect(last?.search).toContain("page=2");
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const from = recorded.length;
    const error = await clientWith({ maxRetries: 1 })
      .allPoliciesListByService({ ...base, serviceName: "broken" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "boom" });
    }
    expect(hitsFor("broken", from)).toBe(2);
  });

  test("does not retry a 401 client error", async () => {
    const from = recorded.length;
    await expect(
      clientWith({ maxRetries: 3 }).allPoliciesListByService({ ...base, serviceName: "unauthorized" })
    ).rejects.toThrow("HTTP 401");
    expect(hitsFor("unauthorized", from)).toBe(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    await expect(
      clientWith({ maxRetries: 0 }).allPoliciesListByService({ ...base, serviceName: "malformed" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("validates path parameters, protocols and URL construction", () => {
    expect(() => fillPath("/a/{b}", {})).toThrow("Missing path parameter: b");
    expect(fillPath("/a/{b}", { b: "x y" })).toBe("/a/x%20y");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/allPolicies")).toThrow(
      "Unsupported protocol"
    );
    const url = new OrchidClient({ baseUrl: "https://management.azure.com" }).buildUrl("/allPolicies", {
      "api-version": "2023-05-01-preview",
      empty: "",
    });
    expect(url.toString()).toBe("https://management.azure.com/allPolicies?api-version=2023-05-01-preview");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const client = new OrchidClient({
      baseUrl,
      maxRetries: 0,
      fetch: (_input, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
          controller.abort();
        }),
    });
    await expect(client.allPoliciesListByService(base, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes a tool per operation with strict Zod schemas and handlers", () => {
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.has(`GET ${SDK_ENDPOINTS[0]?.path}`)).toBe(true);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse(base).success).toBe(true);
    }
  });

  test("all_policies_list_by_service handler executes the SDK call", async () => {
    const tool = createMcpTools(clientWith()).find((entry) => entry.name === "all_policies_list_by_service");
    if (!tool) {
      throw new Error("tool missing");
    }
    const result = await tool.handler(base);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("/policy/global");
  });

  test("handlers report validation and HTTP failures as tool errors", async () => {
    const mcp = createMcpServer(clientWith({ maxRetries: 0 }));
    const invalid = await mcp.callTool("all_policies_list_by_service", { subscriptionId: "sub-1" });
    expect(invalid.isError).toBe(true);
    const failure = await mcp.callTool("all_policies_list_by_service", { ...base, serviceName: "broken" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("503:")).toBe(true);
    const paged = await mcp.callTool("all_policies_list_all", base);
    expect(paged.isError).toBeUndefined();
    const unknown = await mcp.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(mcp.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});
