import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import { OrchidClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";
import { SPEC_PATH, OPERATION_METHODS } from "./codegen";

interface SpecOperation {
  readonly method: string;
  readonly path: string;
}

function specOperations(): SpecOperation[] {
  const spec = JSON.parse(fs.readFileSync(SPEC_PATH, "utf8")) as {
    paths?: Record<string, Record<string, unknown>>;
  };
  const operations: SpecOperation[] = [];
  for (const [p, item] of Object.entries(spec.paths ?? {})) {
    for (const method of OPERATION_METHODS) {
      if (typeof item[method] === "object" && item[method] !== null) {
        operations.push({ method: method.toUpperCase(), path: p });
      }
    }
  }
  return operations;
}

describe("OpenAPI parity", () => {
  const operations = specOperations();
  const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
  const mcpKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));

  test("the spec defines operations", () => {
    expect(operations.length).toBeGreaterThan(0);
  });

  test("the SDK implements every documented operation and nothing more", () => {
    for (const op of operations) {
      expect(sdkKeys.has(`${op.method} ${op.path}`)).toBe(true);
    }
    expect(sdkKeys.size).toBe(operations.length);
  });

  test("the MCP server exposes every documented operation", () => {
    for (const op of operations) {
      expect(mcpKeys.has(`${op.method} ${op.path}`)).toBe(true);
    }
    expect(mcpKeys.size).toBe(operations.length);
  });

  test("path templates are substituted before dispatch", async () => {
    let requested = "";
    const client = new OrchidClient({
      fetch: async (input) => {
        requested = String(input);
        return new Response("{}", { status: 200 });
      },
    });
    await client.request("GET", "/repos/{owner}/{repo}/issues/{issue_number}", {
      pathParams: { owner: "octo", repo: "hello", issue_number: 42 },
    });
    expect(requested).toBe("https://api.github.com/repos/octo/hello/issues/42");
  });

  test("a missing path parameter fails before any network call", async () => {
    const client = new OrchidClient({
      fetch: async () => {
        throw new Error("fetch must not be called");
      },
    });
    await expect(
      client.request("GET", "/repos/{owner}/{repo}", { pathParams: { owner: "octo" } })
    ).rejects.toThrow("Missing path parameter: repo");
  });
});
