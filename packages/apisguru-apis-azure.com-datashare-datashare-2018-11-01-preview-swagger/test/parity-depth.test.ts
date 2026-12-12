import { describe, expect, test } from "bun:test";
import { z } from "zod";
import { API_PATHS, OrchidClient, ROUTES, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, createMcpTools } from "../src/mcp";

/** Replace every `{placeholder}` with a harmless value. */
function fill(template: string): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => `value-${name}`);
}

/** Placeholder names of a template, in declaration order. */
function names(template: string): string[] {
  return [...template.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

const PATH_PARAM = /\{([^}]+)\}/;

function shapeOf(schema: z.ZodTypeAny): z.ZodRawShape {
  return (schema as z.ZodObject<z.ZodRawShape>).shape;
}

/** Minimal input of a tool: every path parameter filled in. */
function validInput(tool: { path: string }): Record<string, unknown> {
  const input: Record<string, unknown> = {};
  for (const name of names(tool.path)) {
    input[name] = "value";
  }
  return input;
}

/** True when the schema reports `skipToken` as an unknown key. */
function rejectsSkipToken(tool: (typeof MCP_TOOLS)[number]): boolean {
  const parsed = tool.inputSchema.safeParse({ ...validInput(tool), skipToken: "token-2" });
  if (parsed.success) {
    return false;
  }
  return parsed.error.issues.some((issue) => {
    if (issue.path.includes("skipToken")) {
      return true;
    }
    return issue.code === "unrecognized_keys" && issue.keys.includes("skipToken");
  });
}

describe("depth: every endpoint is addressable", () => {
  test("all 50 endpoint paths resolve to a same-origin URL", () => {
    const client = new OrchidClient();
    expect(SDK_ENDPOINTS).toHaveLength(50);
    for (const endpoint of SDK_ENDPOINTS) {
      const url = client.buildUrl(fill(endpoint.path), { "api-version": "2018-11-01-preview" });
      expect(url.origin).toBe("https://management.azure.com");
      expect(PATH_PARAM.test(url.pathname)).toBe(false);
      expect(url.searchParams.get("api-version")).toBe("2018-11-01-preview");
    }
  });

  test("every SDK method rejects traversal in each of its path parameters", async () => {
    const client = new OrchidClient({ fetch: async () => new Response("{}", { status: 200 }) });
    const methods = client as unknown as Record<string, (params: Record<string, unknown>) => Promise<unknown>>;
    for (const route of ROUTES) {
      const placeholders = names(API_PATHS[route.key]);
      for (const hostile of placeholders) {
        const params: Record<string, unknown> = {};
        for (const other of placeholders) {
          params[other] = "safe";
        }
        params[hostile] = "../etc/passwd";
        const method = methods[route.name];
        expect(typeof method).toBe("function");
        await expect(method?.(params)).rejects.toThrow("Unsafe path parameter");
      }
    }
  });

  test("every SDK method rejects a percent-encoded traversal value", async () => {
    const client = new OrchidClient({ fetch: async () => new Response("{}", { status: 200 }) });
    const methods = client as unknown as Record<string, (params: Record<string, unknown>) => Promise<unknown>>;
    for (const route of ROUTES) {
      const placeholders = names(API_PATHS[route.key]);
      if (placeholders.length === 0) {
        continue;
      }
      const params: Record<string, unknown> = {};
      for (const name of placeholders) {
        params[name] = "%252e%252e%252f";
      }
      await expect(methods[route.name]?.(params)).rejects.toThrow("Unsafe path parameter");
    }
  });
});

describe("depth: MCP tool surface", () => {
  test("every tool has a unique snake_case name and a strict schema", () => {
    const seen = new Set<string>();
    for (const tool of MCP_TOOLS) {
      expect(seen.has(tool.name)).toBe(false);
      seen.add(tool.name);
      expect(tool.name).toBe(tool.name.toLowerCase());
      expect(tool.operationId.length).toBeGreaterThan(0);
      const shape = shapeOf(tool.inputSchema);
      for (const name of names(tool.path)) {
        expect(name in shape).toBe(true);
      }
      expect("apiVersion" in shape).toBe(true);
      expect(tool.inputSchema.safeParse({ unexpected: 1 }).success).toBe(false);
    }
    expect(seen.size).toBe(SDK_ENDPOINTS.length);
  });

  test("a tool with path parameters rejects an empty input", () => {
    for (const tool of MCP_TOOLS) {
      if (names(tool.path).length > 0) {
        const parsed = tool.inputSchema.safeParse({});
        expect(parsed.success).toBe(false);
        if (!parsed.success) {
          expect(parsed.error.issues.length).toBeGreaterThan(0);
        }
      }
    }
  });

  test("only tools declaring skipToken tolerate it", () => {
    const mismatches: string[] = [];
    for (const tool of MCP_TOOLS) {
      const declared = "skipToken" in shapeOf(tool.inputSchema);
      if (declared === rejectsSkipToken(tool)) {
        mismatches.push(`${tool.name}: declared=${declared}`);
      }
    }
    expect(mismatches).toEqual([]);
  });

  test("every tool reports a transport failure without leaking the token", async () => {
    const secret = "leak-me-not-0123456789";
    const client = new OrchidClient({
      accessToken: secret,
      maxRetries: 0,
      fetch: async () => new Response(JSON.stringify({ error: { code: "Forbidden" } }), { status: 403 }),
    });
    for (const tool of createMcpTools(client)) {
      const result = await tool.handler({ ...validInput(tool), apiVersion: "2018-11-01-preview" });
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text).not.toContain(secret);
    }
  });
});
