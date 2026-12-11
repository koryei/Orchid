import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createClient, SDK_ENDPOINTS, SdkError } from "../src/client";
import { createMcpServer, MCP_TOOLS } from "../src/mcp";

interface Captured {
  method: string;
  pathname: string;
  search: URLSearchParams;
  headers: Headers;
}

const captured: Captured[] = [];
let baseUrl = "";
let server: ReturnType<typeof Bun.serve>;
let rateLimitHits = 0;

const first = <T,>(items: T[]): T => {
  const value = items[0];
  if (value === undefined) throw new Error("expected at least one item");
  return value;
};

const segments = (pathname: string): string[] => pathname.split("/").filter(Boolean);

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      captured.push({
        method: request.method,
        pathname: url.pathname,
        search: url.searchParams,
        headers: request.headers,
      });
      const parts = segments(url.pathname);
      if (parts.includes("rate-limited")) {
        rateLimitHits += 1;
        if (rateLimitHits === 1) {
          return new Response("slow down", {
            status: 429,
            headers: { "retry-after": "0" },
          });
        }
        return Response.json({ ok: true });
      }
      if (parts.includes("missing")) {
        return new Response("nope", { status: 404, headers: { "retry-after": "7" } });
      }
      return Response.json({
        value: [{ id: "tag-1", name: "billing" }],
        nextLink: null,
      });
    },
  });
  baseUrl = server.url.origin;
});

afterAll(() => {
  server.stop(true);
});

const servicePath =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1/apisByTags";

describe("sdk", () => {
  test("declares the spec endpoint with 100% parity", () => {
    expect(SDK_ENDPOINTS).toHaveLength(1);
    const endpoint = first([...SDK_ENDPOINTS]);
    expect(endpoint.method).toBe("GET");
    expect(endpoint.path).toContain("/apisByTags");
    expect(endpoint.operationId).toBe("Api_ListByTags");
  });

  test("issues a GET request with api-version and bearer token", async () => {
    const client = createClient({ baseUrl, token: "token-abc" });
    const response = await client.call("Api_ListByTags", {
      path: { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "svc-1" },
    });
    expect(response.status).toBe(200);
    expect(response.ok).toBe(true);
    const request = first(captured);
    expect(request.method).toBe("GET");
    expect(request.pathname).toBe(servicePath);
    expect(request.search.get("api-version")).toBe("2023-05-01-preview");
    expect(request.headers.get("authorization")).toBe("Bearer token-abc");
    const data = response.data as { value: { id: string }[] };
    expect(first(data.value).id).toBe("tag-1");
  });

  test("serializes query parameters including OData filters", async () => {
    const client = createClient({ baseUrl });
    await client.Api_ListByTags({
      path: { subscriptionId: "sub-2", resourceGroupName: "rg-2", serviceName: "svc-2" },
      query: {
        $filter: "name eq 'billing'",
        $top: 10,
        $skip: 5,
        includeNotTaggedApis: true,
      },
    });
    const request = captured[captured.length - 1];
    if (!request) throw new Error("no request captured");
    expect(request.search.get("$filter")).toBe("name eq 'billing'");
    expect(request.search.get("$top")).toBe("10");
    expect(request.search.get("$skip")).toBe("5");
    expect(request.search.get("includeNotTaggedApis")).toBe("true");
  });

  test("rejects a missing path parameter", async () => {
    const client = createClient({ baseUrl });
    const promise = client.call("Api_ListByTags", {
      path: { subscriptionId: "", resourceGroupName: "rg", serviceName: "svc" },
    });
    await expect(promise).rejects.toBeInstanceOf(SdkError);
  });

  test("retries a 429 response honoring retry-after", async () => {
    const client = createClient({ baseUrl, retryBaseMs: 1 });
    const response = await client.call("Api_ListByTags", {
      path: { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "rate-limited" },
    });
    expect(response.status).toBe(200);
    expect(rateLimitHits).toBe(2);
  });

  test("throws SdkError with status and retry-after on failure", async () => {
    const client = createClient({ baseUrl, maxRetries: 0 });
    try {
      await client.call("Api_ListByTags", {
        path: { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "missing" },
      });
      throw new Error("expected the call to fail");
    } catch (error) {
      expect(error).toBeInstanceOf(SdkError);
      const sdkError = error as SdkError;
      expect(sdkError.status).toBe(404);
      expect(sdkError.retryAfter).toBe(7);
    }
  });
});

describe("mcp", () => {
  test("exposes one tool per endpoint with a strict schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const tool = first(MCP_TOOLS);
    expect(tool.method).toBe("GET");
    expect(tool.path).toContain("/apisByTags");
    expect(typeof tool.inputSchema.safeParse).toBe("function");
    expect(typeof tool.handler).toBe("function");
  });

  test("schema rejects unknown keys and accepts valid path params", () => {
    const tool = first(MCP_TOOLS);
    const valid = tool.inputSchema.safeParse({
      path: { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "svc-1" },
      query: { top: 5, includeNotTaggedApis: false },
    });
    expect(valid.success).toBe(true);
    const invalid = tool.inputSchema.safeParse({
      path: { subscriptionId: "sub-1" },
      unexpected: true,
    });
    expect(invalid.success).toBe(false);
  });

  test("handler executes against the mock server through the SDK client", async () => {
    const mcp = createMcpServer({ baseUrl, token: "token-mcp" });
    const tool = first(mcp.tools);
    const response = await mcp.callTool(tool.name, {
      path: { subscriptionId: "sub-9", resourceGroupName: "rg-9", serviceName: "svc-9" },
      query: { filter: "displayName eq 'x'" },
    });
    expect(response.status).toBe(200);
    const request = captured[captured.length - 1];
    if (!request) throw new Error("no request captured");
    expect(request.pathname).toBe(
      "/subscriptions/sub-9/resourceGroups/rg-9/providers/Microsoft.ApiManagement/service/svc-9/apisByTags"
    );
    expect(request.search.get("$filter")).toBe("displayName eq 'x'");
    expect(request.headers.get("authorization")).toBe("Bearer token-mcp");
  });
});
