import { describe, expect, test } from "bun:test";
import { MariaDBClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "testrg";
const SERVER = "mariadbtestsvc1";

/** Path parameter names used by the OpenAPI document. */
const PLACEHOLDERS: readonly string[] = [
  "subscriptionId",
  "resourceGroupName",
  "serverName",
  "configurationName",
  "databaseName",
  "firewallRuleName",
  "securityAlertPolicyName",
  "virtualNetworkRuleName",
  "locationName",
];

const VALUES: Readonly<Record<string, string>> = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: RESOURCE_GROUP,
  serverName: SERVER,
  configurationName: "max_connections",
  databaseName: "db1",
  firewallRuleName: "rule1",
  securityAlertPolicyName: "Default",
  virtualNetworkRuleName: "vnet1",
  locationName: "westus",
};

/** Every placeholder used by a template, in order of appearance. */
function placeholdersOf(template: string): string[] {
  return [...template.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

function argsFor(template: string): Record<string, string> {
  const args: Record<string, string> = {};
  for (const name of placeholdersOf(template)) {
    const value = VALUES[name];
    if (value === undefined) {
      throw new Error(`no sample value for ${name}`);
    }
    args[name] = value;
  }
  return args;
}

/** Render a template the same way the SDK does. */
function expectedPath(template: string): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => VALUES[name] ?? "");
}

const EVERY_PATH = [
  ...SDK_ENDPOINTS.map((entry) => entry.path),
  ...MCP_TOOLS.map((tool) => tool.path),
];

describe("chaos: every OpenAPI path parameter is known", () => {
  test("templates only use the documented placeholder set", () => {
    expect(EVERY_PATH.length).toBeGreaterThan(0);
    for (const template of EVERY_PATH) {
      for (const name of placeholdersOf(template)) {
        expect(PLACEHOLDERS).toContain(name);
      }
    }
  });
});

describe("chaos: header and query edge cases", () => {
  test("a caller-supplied api-version query is overridden by the client version", async () => {
    const seen: string[] = [];
    const fetch: FetchLike = async (input) => {
      seen.push(String(input));
      return new Response(JSON.stringify({ value: [] }), { status: 200 });
    };
    const client = new MariaDBClient({ fetch, apiVersion: "2020-01-01", maxRetries: 0 });
    await client.listOperations();
    const url = new URL(seen[0] ?? "");
    expect(url.searchParams.getAll("api-version")).toEqual(["2020-01-01"]);
  });

  test("does not send Authorization when no token is configured", async () => {
    let authorization: string | null = "unset";
    const fetch: FetchLike = async (_input, init) => {
      authorization = new Headers(init?.headers).get("Authorization");
      return new Response(null, { status: 204 });
    };
    const client = new MariaDBClient({ fetch, maxRetries: 0 });
    await client.restartServer(SUBSCRIPTION, RESOURCE_GROUP, SERVER);
    expect(authorization).toBeNull();
  });

  test("extra headers are merged and case-insensitively readable", async () => {
    let headers = new Headers();
    const fetch: FetchLike = async (_input, init) => {
      headers = new Headers(init?.headers);
      return new Response(JSON.stringify({}), { status: 200 });
    };
    const client = new MariaDBClient({
      fetch,
      token: "t",
      headers: { "x-ms-client-request-id": "abc" },
      maxRetries: 0,
    });
    await client.listOperations();
    expect(headers.get("X-MS-Client-Request-Id")).toBe("abc");
    expect(headers.get("Accept")).toBe("application/json");
  });

  test("a trailing slash on the base URL does not double the path separator", () => {
    const client = new MariaDBClient({ baseUrl: "https://management.azure.com/" });
    expect(client.buildUrl("/providers/Microsoft.DBforMariaDB/operations").pathname).toBe(
      "/providers/Microsoft.DBforMariaDB/operations"
    );
  });
});

describe("chaos: MCP dispatch across the whole catalogue", () => {
  test("every tool rejects missing path parameters before touching the network", async () => {
    let networkCalls = 0;
    const fetch: FetchLike = async () => {
      networkCalls += 1;
      return new Response(JSON.stringify({}), { status: 200 });
    };
    const mcp = createMcpServer(new MariaDBClient({ fetch, maxRetries: 0 }));
    for (const tool of MCP_TOOLS) {
      if (placeholdersOf(tool.path).length === 0) {
        expect(tool.inputSchema.safeParse({}).success).toBe(true);
        continue;
      }
      const missing = await mcp.callTool(tool.name, {});
      expect(missing.isError).toBe(true);
      const unknownKey = await mcp.callTool(tool.name, { subscriptionId: SUBSCRIPTION, bogus: 1 });
      expect(unknownKey.isError).toBe(true);
    }
    expect(networkCalls).toBe(0);
  });

  test("GET tools dispatch to the documented template path", async () => {
    const paths: string[] = [];
    const fetch: FetchLike = async (input) => {
      paths.push(new URL(String(input)).pathname);
      return new Response(JSON.stringify({}), { status: 200 });
    };
    const mcp = createMcpServer(new MariaDBClient({ fetch, maxRetries: 0 }));
    const getTools = MCP_TOOLS.filter((tool) => tool.method === "GET");
    for (const tool of getTools) {
      const result = await mcp.callTool(tool.name, argsFor(tool.path));
      expect(result.isError).toBeUndefined();
    }
    expect(paths).toEqual(getTools.map((tool) => expectedPath(tool.path)));
  });

  test("DELETE tools tolerate an empty 204 and report null content", async () => {
    const fetch: FetchLike = async () => new Response(null, { status: 204 });
    const mcp = createMcpServer(new MariaDBClient({ fetch, maxRetries: 0 }));
    const deleteTools = MCP_TOOLS.filter((tool) => tool.method === "DELETE");
    expect(deleteTools.length).toBeGreaterThan(0);
    for (const tool of deleteTools) {
      const result = await mcp.callTool(tool.name, argsFor(tool.path));
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.text).toBe("null");
    }
  });

  test("unknown tools and malformed JSON both come back as tool errors", async () => {
    const fetch: FetchLike = async () => new Response("{oops", { status: 200 });
    const mcp = createMcpServer(new MariaDBClient({ fetch, maxRetries: 0 }));
    const unknown = await mcp.callTool("nope", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toBe("Unknown tool: nope");
    const malformed = await mcp.callTool("operations_list", {});
    expect(malformed.isError).toBe(true);
    expect(malformed.content[0]?.text).toBe("200: Malformed JSON response");
  });
});
