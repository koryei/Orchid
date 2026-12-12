import { describe, expect, test } from "bun:test";
import { GraphClient, type FetchLike, type OperationId } from "../src/client";
import { MCP_TOOLS, createMcpTools, type McpTool } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: () => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler();
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const TENANT = "contoso.onmicrosoft.com";

/** Non-tenant placeholders of one route path template. */
function placeholders(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1] ?? "";
    if (name.length > 0 && name !== "tenantID") {
      names.push(name);
    }
  }
  return names;
}

/** Declared keys of a tool's strict object schema. */
function schemaKeys(tool: McpTool): string[] {
  const parsed = tool.inputSchema.safeParse({});
  const keys = new Set(placeholders(tool.path));
  if (tool.inputSchema.safeParse({ unexpected: true }).success === false) {
    const error = tool.inputSchema.safeParse({ unexpected: true });
    if (!error.success) {
      for (const issue of error.error.issues) {
        if (issue.code === "unrecognized_keys") {
          for (const key of issue.keys) {
            keys.add(key);
          }
        }
      }
    }
  }
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === "string") {
        keys.add(key);
      }
    }
  }
  return [...keys].sort();
}

function requireTool(name: string): McpTool {
  const tool = MCP_TOOLS.find((entry) => entry.name === name);
  if (!tool) {
    throw new Error(`missing MCP tool ${name}`);
  }
  return tool;
}

describe("MCP schema generation from route paths", () => {
  test("every path placeholder is a required field of its tool schema", () => {
    for (const tool of MCP_TOOLS) {
      const names = placeholders(tool.path);
      if (names.length === 0) {
        continue;
      }
      const missing = tool.inputSchema.safeParse({});
      expect(missing.success).toBe(false);
      if (!missing.success) {
        const reported = missing.error.issues.map((issue) => issue.path[0]);
        for (const name of names) {
          expect(reported).toContain(name);
        }
      }
    }
  });

  test("path parameters are accepted once supplied", () => {
    for (const tool of MCP_TOOLS) {
      const names = placeholders(tool.path);
      if (names.length === 0) {
        continue;
      }
      const input: Record<string, string> = {};
      for (const name of names) {
        input[name] = "object-id";
      }
      const parsed = tool.inputSchema.safeParse(input);
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          expect(names).not.toContain(issue.path[0]);
        }
      }
    }
  });

  test("path parameter schemas accept identifiers and reject traversal", () => {
    const domain = requireTool("domains_get");
    expect(domain.path).toBe("/{tenantID}/domains/{domainName}");
    expect(domain.inputSchema.safeParse({ domainName: "contoso.com" }).success).toBe(true);
    expect(domain.inputSchema.safeParse({ domainName: "../other" }).success).toBe(false);
    expect(domain.inputSchema.safeParse({ domainName: "a/b" }).success).toBe(false);
    expect(domain.inputSchema.safeParse({ domainName: "" }).success).toBe(false);

    const user = requireTool("users_get");
    expect(user.inputSchema.safeParse({ upnOrObjectId: "alice@contoso.com" }).success).toBe(true);
    expect(user.inputSchema.safeParse({ upnOrObjectId: "..%2fsecrets" }).success).toBe(false);
  });

  test("optional query parameters are bounded and typed", () => {
    const tool = requireTool("users_list");
    expect(tool.inputSchema.safeParse({}).success).toBe(true);
    expect(tool.inputSchema.safeParse({ $top: 5, $filter: "startswith(displayName,'a')" }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ $top: 0 }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ $top: 1_000 }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ $filter: "a".repeat(4_096) }).success).toBe(false);
  });

  test("strict schemas reject unknown keys", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("every tool has a non-empty description and a unique lower-case name", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const tool of MCP_TOOLS) {
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.name).toBe(tool.name.toLowerCase());
      expect(schemaKeys(tool).length).toBeGreaterThanOrEqual(placeholders(tool.path).length);
    }
  });
});

describe("GraphClient URL assembly", () => {
  test("rejects a missing path parameter", () => {
    const client = new GraphClient({ tenantId: TENANT });
    expect(() => client.buildUrl("/{tenantID}/users/{upnOrObjectId}")).toThrow("Missing required path parameter");
  });

  test("drops empty and undefined query values", () => {
    const client = new GraphClient({ tenantId: TENANT });
    const url = client.buildUrl("/{tenantID}/users", {}, { $filter: "", $top: undefined, $expand: null });
    expect([...url.searchParams.keys()]).toEqual(["api-version"]);
  });

  test("rejects oversized query values", () => {
    const client = new GraphClient({ tenantId: TENANT });
    expect(() => client.buildUrl("/{tenantID}/users", {}, { $filter: "a".repeat(8_193) })).toThrow(
      "Query parameter too long"
    );
  });

  test("uses a trailing-slash base URL without doubling the separator", () => {
    const client = new GraphClient({ baseUrl: "https://graph.windows.net/", tenantId: TENANT });
    expect(client.buildUrl("/{tenantID}/domains").pathname).toBe(`/${TENANT}/domains`);
  });

  test("the by-app-id route encodes its path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: "sp-1" }));
    const client = new GraphClient({ fetch, tenantId: TENANT });
    const result = await client.getServicePrincipalIdByAppId("app 1");
    expect(result).toEqual({ value: "sp-1" });
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/${TENANT}/servicePrincipalsByAppId/app%201/objectId`);
  });

  test("empty-response operations discard a JSON body", async () => {
    const { fetch } = mockFetch(() => json({ ignored: true }));
    const client = new GraphClient({ fetch, tenantId: TENANT });
    await expect(client.deleteGroup("g-1")).resolves.toBeUndefined();
    await expect(client.removeGroupOwner("g-1", "o-1")).resolves.toBeUndefined();
  });

  test("unknown operation ids are named in the error", async () => {
    const client = new GraphClient({ tenantId: TENANT });
    await expect(client.request("Missing_Operation" as OperationId)).rejects.toThrow(
      "Unknown operation: Missing_Operation"
    );
  });
});

describe("MCP handler wiring", () => {
  test("validated query parameters reach the request URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const tools = createMcpTools(new GraphClient({ fetch, tenantId: TENANT }));
    const listUsers = tools.find((entry) => entry.name === "users_list");
    if (!listUsers) {
      throw new Error("users_list tool missing");
    }
    const result = await listUsers.handler({ $filter: "x eq 1", $top: 5 });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("x eq 1");
    expect(url.searchParams.get("$top")).toBe("5");
  });

  test("path parameters reach the request URL and bodies are serialized", async () => {
    const { fetch, calls } = mockFetch(() => json({ objectId: "g-1" }));
    const tools = createMcpTools(new GraphClient({ fetch, tenantId: TENANT }));
    const addOwner = tools.find((entry) => entry.name === "groups_add_owner");
    if (!addOwner) {
      throw new Error("groups_add_owner tool missing");
    }
    const result = await addOwner.handler({
      objectId: "g-1",
      body: { url: `https://graph.windows.net/${TENANT}/directoryObjects/o-1` },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/${TENANT}/groups/g-1/$links/owners`);
    const sent = JSON.parse(calls[0]?.body ?? "{}") as Record<string, unknown>;
    expect(String(sent["url"])).toContain("directoryObjects");
  });

  test("invalid input never dispatches a request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const tools = createMcpTools(new GraphClient({ fetch, tenantId: TENANT }));
    const getUser = tools.find((entry) => entry.name === "users_get");
    if (!getUser) {
      throw new Error("users_get tool missing");
    }
    const result = await getUser.handler({ upnOrObjectId: "../escape" });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});
