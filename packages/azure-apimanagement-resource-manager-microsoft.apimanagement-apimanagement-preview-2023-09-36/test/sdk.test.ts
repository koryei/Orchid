import { afterEach, describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type PolicyRestrictionContract,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  method: string;
  pathname: string;
  search: URLSearchParams;
  headers: Headers;
  body: string;
  ifMatch: string | null;
  authorization: string | null;
}

interface MockServer {
  baseUrl: string;
  calls: Recorded[];
  stop(): void;
}

const servers: MockServer[] = [];

afterEach(() => {
  while (servers.length > 0) {
    servers.pop()?.stop();
  }
});

/** Start a real HTTP mock server on an ephemeral port. */
function startServer(
  handle: (call: Recorded) => Response | Promise<Response>
): MockServer {
  const calls: Recorded[] = [];
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.method === "HEAD" ? "" : await request.text();
      const call: Recorded = {
        method: request.method,
        pathname: url.pathname,
        search: url.searchParams,
        headers: request.headers,
        body,
        ifMatch: request.headers.get("If-Match"),
        authorization: request.headers.get("Authorization"),
      };
      calls.push(call);
      return handle(call);
    },
  });
  const mock: MockServer = {
    baseUrl: `http://127.0.0.1:${server.port}`,
    calls,
    stop: () => {
      server.stop(true);
    },
  };
  servers.push(mock);
  return mock;
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const scope = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };
const itemScope = { ...scope, policyRestrictionId: "pr-1" };
const COLLECTION_PATH =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/policyRestrictions";
const ITEM_PATH = `${COLLECTION_PATH}/pr-1`;

const sampleContract: PolicyRestrictionContract = {
  id: ITEM_PATH,
  name: "pr-1",
  type: "Microsoft.ApiManagement/service/policyRestrictions",
  properties: { scope: "Tenant", requireBase: "false" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(6);
    expect(keys).toContain(`GET ${COLLECTION_PATH.replace("sub-1", "{subscriptionId}")}`.replace("rg-1", "{resourceGroupName}").replace("apim-1", "{serviceName}"));
    expect(keys).toContain(`HEAD ${ITEM_PATH.replace("sub-1", "{subscriptionId}").replace("rg-1", "{resourceGroupName}").replace("apim-1", "{serviceName}").replace("pr-1", "{policyRestrictionId}")}`);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient against a real mock HTTP server", () => {
  test("lists policy restrictions with api-version and bearer auth", async () => {
    const server = startServer(() => json({ value: [sampleContract], count: 1 }));
    const client = createClient({ baseUrl: server.baseUrl, accessToken: "token-1" });
    const page = await client.policyRestrictionListByService(scope);

    expect(page.count).toBe(1);
    expect(page.value?.[0]?.name).toBe("pr-1");
    expect(server.calls).toHaveLength(1);
    const call = server.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.pathname).toBe(COLLECTION_PATH);
    expect(call?.search.get("api-version")).toBe("2023-09-01-preview");
    expect(call?.authorization).toBe("Bearer token-1");
  });

  test("reads the entity tag from a HEAD response", async () => {
    const server = startServer(() => new Response(null, { status: 200, headers: { ETag: "\"abc\"" } }));
    const client = new OrchidClient({ baseUrl: server.baseUrl });
    const result = await client.policyRestrictionGetEntityTag(itemScope);

    expect(result.status).toBe(200);
    expect(result.etag).toBe("\"abc\"");
    expect(server.calls[0]?.method).toBe("HEAD");
    expect(server.calls[0]?.pathname).toBe(ITEM_PATH);
  });

  test("creates a restriction with PUT, If-Match and a JSON body", async () => {
    const server = startServer(() => json(sampleContract, 201, { ETag: "\"v1\"" }));
    const client = new OrchidClient({ baseUrl: server.baseUrl });
    const created = await client.policyRestrictionCreateOrUpdate(itemScope, sampleContract, {
      ifMatch: "\"v0\"",
    });

    expect(created.name).toBe("pr-1");
    const call = server.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.ifMatch).toBe("\"v0\"");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(sampleContract);
  });

  test("patches a restriction and requires If-Match", async () => {
    const server = startServer(() => json(sampleContract));
    const client = new OrchidClient({ baseUrl: server.baseUrl });
    await expect(client.policyRestrictionUpdate(itemScope, sampleContract)).rejects.toThrow(
      "If-Match is required"
    );
    expect(server.calls).toHaveLength(0);

    const updated = await client.policyRestrictionUpdate(itemScope, sampleContract, { ifMatch: "\"v1\"" });
    expect(updated.name).toBe("pr-1");
    expect(server.calls[0]?.method).toBe("PATCH");
    expect(server.calls[0]?.ifMatch).toBe("\"v1\"");
  });

  test("deletes a restriction and tolerates an empty 204 body", async () => {
    const server = startServer(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ baseUrl: server.baseUrl });
    await expect(client.policyRestrictionDelete(itemScope)).resolves.toBeUndefined();
    expect(server.calls[0]?.method).toBe("DELETE");
    expect(server.calls[0]?.pathname).toBe(ITEM_PATH);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError on 404", async () => {
    let attempts = 0;
    const server = startServer(() => {
      attempts += 1;
      if (attempts === 1) {
        return json({ error: "slow down" }, 429, { "Retry-After": "0" });
      }
      return json({ error: { message: "missing" } }, 404);
    });
    const client = new OrchidClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.policyRestrictionGet(itemScope).catch((err: unknown) => err);

    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
    }
    expect(server.calls).toHaveLength(2);
  });

  test("rejects path traversal in path parameters before any request", async () => {
    const server = startServer(() => json(sampleContract));
    const client = new OrchidClient({ baseUrl: server.baseUrl });
    await expect(
      client.policyRestrictionGet({ ...scope, policyRestrictionId: "../../secrets" })
    ).rejects.toThrow("Invalid path parameter");
    expect(server.calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(6);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(6);
  });

  test("list tool handler executes the SDK call against the mock server", async () => {
    const server = startServer(() => json({ value: [sampleContract] }));
    const tools = createMcpTools(new OrchidClient({ baseUrl: server.baseUrl }));
    const tool = tools.find((entry) => entry.name === "policy_restriction_list_by_service");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler(scope);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("pr-1");
    expect(server.calls[0]?.pathname).toBe(COLLECTION_PATH);
  });

  test("server reports validation and HTTP failures as tool errors", async () => {
    const server = startServer(() => json({ error: "forbidden" }, 403));
    const mcp = createMcpServer(new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 0 }));

    const invalid = await mcp.callTool("policy_restriction_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);

    const failure = await mcp.callTool("policy_restriction_get", itemScope);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);

    const unknown = await mcp.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(mcp.listTools()).toHaveLength(6);
  });
});
