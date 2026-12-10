import { describe, expect, test } from "bun:test";
import {
  ApiError,
  InfraRoleClient,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  createMcpServer,
  type FetchLike,
} from "../src/index";

const SCOPE = {
  subscriptionId: "20ff7fc3-e762-44dd-bd96-b71116dcdc23",
  resourceGroupName: "System.local",
  location: "local",
};

const ROLE_REF = { ...SCOPE, infraRole: "Storage services" };

const ROLE_BODY = {
  id: "/subscriptions/20ff7fc3/resourceGroups/System.local/providers/Microsoft.Fabric.Admin/fabricLocations/local/infraRoles/Storage",
  location: "local",
  name: "Storage",
  properties: { displayName: "Storage services", instances: ["AzS-ACS01"], restartable: true },
  tags: {},
  type: "Microsoft.Fabric.Admin/fabricLocations/infraRoles",
};

interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Record<string, string>;
}

function mockFetch(
  responder: (url: string, init?: RequestInit) => Response | Promise<Response>,
  recorded: Recorded[] = []
): FetchLike {
  return async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const headerRecord: Record<string, string> = {};
    new Headers(init?.headers).forEach((value, key) => {
      headerRecord[key] = value;
    });
    recorded.push({ url, method: init?.method ?? "GET", headers: headerRecord });
    return responder(url, init);
  };
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("SDK_ENDPOINTS", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/infraRoles",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/infraRoles/{infraRole}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/infraRoles/{infraRole}/Restart",
    ]);
  });
});

describe("InfraRoleClient", () => {
  test("lists infrastructure roles with api-version and OData filter", async () => {
    const recorded: Recorded[] = [];
    const client = new InfraRoleClient({
      baseUrl: "https://adminmanagement.local.azurestack.external",
      token: "secret-token",
      fetch: mockFetch(
        () => jsonResponse({ value: [ROLE_BODY], nextLink: "https://next" }),
        recorded
      ),
    });

    const result = await client.listInfraRoles({ ...SCOPE, filter: "restartable eq true" });

    expect(result.nextLink).toBe("https://next");
    expect(result.value?.length).toBe(1);
    expect(result.value?.[0]?.properties?.restartable).toBe(true);
    const first = recorded[0];
    expect(first).toBeDefined();
    expect(first?.method).toBe("GET");
    expect(first?.url).toContain(
      "/subscriptions/20ff7fc3-e762-44dd-bd96-b71116dcdc23/resourceGroups/System.local/providers/Microsoft.Fabric.Admin/fabricLocations/local/infraRoles"
    );
    expect(first?.url).toContain("api-version=2016-05-01");
    expect(first?.url).toContain("%24filter=restartable+eq+true");
    expect(first?.headers["authorization"]).toBe("Bearer secret-token");
    expect(first?.headers["accept"]).toBe("application/json");
  });

  test("gets a single infrastructure role and encodes the role name", async () => {
    const recorded: Recorded[] = [];
    const client = new InfraRoleClient({
      fetch: mockFetch(() => jsonResponse(ROLE_BODY), recorded),
    });

    const role = await client.getInfraRole(ROLE_REF);

    expect(role.name).toBe("Storage");
    expect(role.properties?.displayName).toBe("Storage services");
    expect(recorded[0]?.url).toContain("/infraRoles/Storage%20services?");
  });

  test("restarts an infrastructure role with POST and tolerates an empty body", async () => {
    const recorded: Recorded[] = [];
    const client = new InfraRoleClient({
      fetch: mockFetch(() => new Response(null, { status: 202 }), recorded),
    });

    await client.restartInfraRole(ROLE_REF);

    expect(recorded.length).toBe(1);
    expect(recorded[0]?.method).toBe("POST");
    expect(recorded[0]?.url).toContain("/infraRoles/Storage%20services/Restart?api-version=2016-05-01");
  });

  test("retries 429 responses honoring Retry-After", async () => {
    let calls = 0;
    const client = new InfraRoleClient({
      maxRetries: 2,
      baseDelayMs: 1,
      fetch: mockFetch(() => {
        calls += 1;
        if (calls === 1) {
          return jsonResponse({ error: "throttled" }, 429, { "Retry-After": "0" });
        }
        return jsonResponse({ value: [] });
      }),
    });

    const result = await client.listInfraRoles(SCOPE);

    expect(calls).toBe(2);
    expect(result.value).toEqual([]);
  });

  test("throws ApiError with status and body on 404", async () => {
    const client = new InfraRoleClient({
      maxRetries: 0,
      fetch: mockFetch(() => jsonResponse({ message: "NOT FOUND" }, 404)),
    });

    let caught: unknown = null;
    try {
      await client.getInfraRole(ROLE_REF);
    } catch (error) {
      caught = error;
    }

    expect(caught instanceof ApiError).toBe(true);
    const apiError = caught as ApiError;
    expect(apiError.status).toBe(404);
    expect(apiError.body).toEqual({ message: "NOT FOUND" });
  });

  test("rejects path traversal in path parameters", async () => {
    const client = new InfraRoleClient({ fetch: mockFetch(() => jsonResponse({})) });
    let message = "";
    try {
      await client.getInfraRole({ ...SCOPE, infraRole: "../../secrets" });
    } catch (error) {
      message = error instanceof Error ? error.message : "";
    }
    expect(message).toContain("Unsafe path parameter");
  });

  test("blocks cross-origin base urls", () => {
    const client = new InfraRoleClient({ baseUrl: "https://example.invalid" });
    const url = client.buildUrl("/infraRoles");
    expect(url.origin).toBe("https://example.invalid");
    expect(() => client.buildUrl("//evil.invalid/infraRoles")).toThrow("URL origin mismatch");
  });
});

describe("MCP tools", () => {
  test("declares one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
      expect(
        tool.inputSchema.safeParse({ ...SCOPE, infraRole: "x", rogue: true }).success
      ).toBe(false);
    }
  });

  test("infra_roles_list handler executes against the SDK client", async () => {
    const recorded: Recorded[] = [];
    const server = createMcpServer(
      new InfraRoleClient({ fetch: mockFetch(() => jsonResponse({ value: [ROLE_BODY] }), recorded) })
    );

    const result = await server.callTool("infra_roles_list", SCOPE);

    expect(result.isError).toBeUndefined();
    expect(recorded.length).toBe(1);
    const parsed = JSON.parse(result.content[0]?.text ?? "{}") as { value?: unknown[] };
    expect(parsed.value?.length).toBe(1);
  });

  test("infra_roles_get handler returns the role payload", async () => {
    const server = createMcpServer(
      new InfraRoleClient({ fetch: mockFetch(() => jsonResponse(ROLE_BODY)) })
    );

    const result = await server.callTool("infra_roles_get", ROLE_REF);
    const parsed = JSON.parse(result.content[0]?.text ?? "{}") as { name?: string };
    expect(parsed.name).toBe("Storage");
  });

  test("infra_roles_restart handler performs the POST", async () => {
    const recorded: Recorded[] = [];
    const server = createMcpServer(
      new InfraRoleClient({ fetch: mockFetch(() => new Response(null, { status: 200 }), recorded) })
    );

    const result = await server.callTool("infra_roles_restart", ROLE_REF);

    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(recorded[0]?.method).toBe("POST");
  });

  test("handler reports validation errors instead of throwing", async () => {
    const server = createMcpServer(new InfraRoleClient({ fetch: mockFetch(() => jsonResponse({})) }));
    const result = await server.callTool("infra_roles_get", { subscriptionId: "" });
    expect(result.isError).toBe(true);
  });

  test("unknown tool returns an error result", async () => {
    const server = createMcpServer(new InfraRoleClient({ fetch: mockFetch(() => jsonResponse({})) }));
    const result = await server.callTool("missing_tool", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unknown tool");
  });
});
