import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const DESCRIPTIONS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyDescriptions";

const BASE_PARAMS = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "rg-orchid",
  serviceName: "apim-orchid",
};

const DESCRIPTIONS = {
  count: 2,
  value: [
    {
      id: "/subscriptions/s/resourceGroups/rg/providers/Microsoft.ApiManagement/service/svc/policyDescriptions/1",
      name: "1",
      type: "Microsoft.ApiManagement/service/policyDescriptions",
      properties: { description: "Rate limiting policy", scope: 1 },
    },
    {
      name: "2",
      properties: { description: "Caching policy", scope: 2 },
    },
  ],
};

interface Recorded {
  method: string;
  pathname: string;
  query: Record<string, string>;
  headers: Record<string, string>;
}

interface MockServer {
  baseUrl: string;
  calls: Recorded[];
}

type Responder = (call: Recorded, index: number) => Response;

let active: { stop: () => void } | null = null;

function startServer(responder: Responder): MockServer {
  const calls: Recorded[] = [];
  const server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      const call: Recorded = {
        method: request.method,
        pathname: url.pathname,
        query: Object.fromEntries(url.searchParams.entries()),
        headers: Object.fromEntries(request.headers.entries()),
      };
      calls.push(call);
      return responder(call, calls.length - 1);
    },
  });
  active = { stop: () => server.stop(true) };
  return { baseUrl: `http://127.0.0.1:${server.port}`, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

afterEach(() => {
  active?.stop();
  active = null;
});

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(1);
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${DESCRIPTIONS_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "PolicyDescription_ListByService",
    ]);
  });
});

describe("OrchidClient against a live mock server", () => {
  test("lists policy descriptions with api-version and bearer auth", async () => {
    const server = startServer(() => json(DESCRIPTIONS));
    const client = new OrchidClient({ baseUrl: server.baseUrl, accessToken: "token-123" });
    const result = await client.policyDescriptionListByService(BASE_PARAMS);

    expect(result).toEqual(DESCRIPTIONS);
    expect(result.count).toBe(2);
    expect(result.value).toHaveLength(2);
    expect(server.calls).toHaveLength(1);
    expect(server.calls[0]?.method).toBe("GET");
    expect(server.calls[0]?.pathname).toBe(
      `/subscriptions/${BASE_PARAMS.subscriptionId}/resourceGroups/${BASE_PARAMS.resourceGroupName}` +
        `/providers/Microsoft.ApiManagement/service/${BASE_PARAMS.serviceName}/policyDescriptions`
    );
    expect(server.calls[0]?.query["api-version"]).toBe("2023-09-01-preview");
    expect(server.calls[0]?.query["scope"]).toBeUndefined();
    expect(server.calls[0]?.headers["authorization"]).toBe("Bearer token-123");
    expect(server.calls[0]?.headers["accept"]).toBe("application/json");
  });

  test("forwards the scope query parameter and honours apiVersion overrides", async () => {
    const server = startServer(() => json({ count: 0, value: [] }));
    const client = createClient({ baseUrl: server.baseUrl, apiVersion: "custom-version" });
    await client.policyDescriptionListByService({ ...BASE_PARAMS, scope: "Api" });

    expect(server.calls[0]?.query["scope"]).toBe("Api");
    expect(server.calls[0]?.query["api-version"]).toBe("custom-version");
    expect(server.calls[0]?.headers["authorization"]).toBeUndefined();
  });

  test("resolves a function access token on each request", async () => {
    const server = startServer(() => json(DESCRIPTIONS));
    let refreshes = 0;
    const client = createClient({
      baseUrl: server.baseUrl,
      accessToken: () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.policyDescriptionListByService(BASE_PARAMS);
    await client.policyDescriptionListByService(BASE_PARAMS);

    expect(server.calls.map((call) => call.headers["authorization"])).toEqual([
      "Bearer token-1",
      "Bearer token-2",
    ]);
    expect(refreshes).toBe(2);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const server = startServer((_call, index) =>
      index === 0
        ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" })
        : json(DESCRIPTIONS)
    );
    const client = new OrchidClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.policyDescriptionListByService(BASE_PARAMS)).resolves.toEqual(DESCRIPTIONS);
    expect(server.calls).toHaveLength(2);
  });

  test("surfaces ApiError when a 503 exhausts retries", async () => {
    const server = startServer(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .policyDescriptionListByService(BASE_PARAMS)
      .catch((caught: unknown) => caught);

    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(server.calls).toHaveLength(2);
  });

  test("does not retry 404 responses", async () => {
    const server = startServer(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 3 });
    await expect(client.policyDescriptionListByService(BASE_PARAMS)).rejects.toThrow("HTTP 404");
    expect(server.calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const server = startServer(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    await expect(client.policyDescriptionListByService(BASE_PARAMS)).rejects.toThrow(
      "Malformed JSON response"
    );
  });
});

describe("SDK hardening", () => {
  test("blocks path traversal, missing path parameters and non-http protocols", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl(DESCRIPTIONS_PATH, { ...BASE_PARAMS, resourceGroupName: "../other" })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(DESCRIPTIONS_PATH, { ...BASE_PARAMS, serviceName: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() =>
      client.buildUrl(DESCRIPTIONS_PATH, { subscriptionId: "sub", resourceGroupName: "rg" })
    ).toThrow("Missing required path parameter");
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(DESCRIPTIONS_PATH, BASE_PARAMS)
    ).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in header values", async () => {
    const server = startServer(() => json(DESCRIPTIONS));
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      headers: { "X-Test": "a\r\nInjected: 1" },
    });
    await expect(client.policyDescriptionListByService(BASE_PARAMS)).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(server.calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with a strict Zod schema", () => {
    expect(MCP_TOOLS).toHaveLength(1);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${DESCRIPTIONS_PATH}`,
    ]);
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(["PolicyDescription_ListByService"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("policy_description_list_by_service handler executes the SDK call", async () => {
    const server = startServer(() => json(DESCRIPTIONS));
    const tools = createMcpTools(new OrchidClient({ baseUrl: server.baseUrl }));
    const tool = tools.find((entry) => entry.name === "policy_description_list_by_service");
    if (!tool) {
      throw new Error("policy_description_list_by_service tool missing");
    }
    const result = await tool.handler({ ...BASE_PARAMS, scope: "Product" });

    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(DESCRIPTIONS));
    expect(server.calls[0]?.query["scope"]).toBe("Product");
    expect(server.calls[0]?.query["api-version"]).toBe("2023-09-01-preview");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const server = startServer(() => json({ error: { code: "NotFound" } }, 404));
    const mcp = createMcpServer(new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 0 }));

    const invalid = await mcp.callTool("policy_description_list_by_service", {
      ...BASE_PARAMS,
      serviceName: "bad name!",
    });
    expect(invalid.isError).toBe(true);

    const wrongEnum = await mcp.callTool("policy_description_list_by_service", {
      ...BASE_PARAMS,
      scope: "Unknown",
    });
    expect(wrongEnum.isError).toBe(true);

    const failure = await mcp.callTool("policy_description_list_by_service", BASE_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = startServer(() => json({ count: 0, value: [] }));
    const mcp = createMcpServer(new OrchidClient({ baseUrl: server.baseUrl }));

    const result = await mcp.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(mcp.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(mcp.tools).toHaveLength(1);
    expect(mcp.name).toBe(
      "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-09-22"
    );
    expect(mcp.version).toBe("0.0.1");
  });
});
