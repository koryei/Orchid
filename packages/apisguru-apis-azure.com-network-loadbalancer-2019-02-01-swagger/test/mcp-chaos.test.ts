import { describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

/** Minimal valid input for a tool: one value per path placeholder plus a body. */
function toolInput(toolPath: string, method: string, name = ""): Record<string, unknown> {
  const input: Record<string, unknown> = {};
  for (const match of toolPath.matchAll(/\{(\w+)\}/g)) {
    const key = match[1] ?? "";
    input[key] = key === "subscriptionId" ? "subid" : `${key}-value`;
  }
  if (method === "PUT" || method === "PATCH") {
    input.body = name.includes("inbound_nat_rules")
      ? { properties: { frontendPort: 80, protocol: "Tcp" } }
      : { tags: { team: "core" } };
  }
  return input;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function countingFetch(statuses: number[]): { fetch: FetchLike; calls: () => number } {
  let count = 0;
  const fetchImpl: FetchLike = async () => {
    const status = statuses[Math.min(count, statuses.length - 1)] ?? 200;
    count += 1;
    return status === 200 ? json({ value: [] }) : json({ message: "transient" }, status);
  };
  return { fetch: fetchImpl, calls: () => count };
}

const RG = { subscriptionId: "subid", resourceGroupName: "rg1" };
const LB = { ...RG, loadBalancerName: "lb" };

function pathParamCount(toolPath: string): number {
  return (toolPath.match(/\{/g) ?? []).length;
}

describe("MCP chaos paths", () => {
  test("every MCP tool rejects a request body sent to a bodyless operation", () => {
    for (const tool of MCP_TOOLS) {
      if (tool.method === "PUT" || tool.method === "PATCH") continue;
      const parsed = tool.inputSchema.safeParse({
        ...toolInput(tool.path, tool.method, tool.name),
        body: { tags: { a: "b" } },
      });
      expect(parsed.success).toBe(false);
    }
  });

  test("every MCP tool requires exactly its own path parameters", () => {
    for (const tool of MCP_TOOLS) {
      const parsed = tool.inputSchema.safeParse({ subscriptionId: "subid" });
      expect(parsed.success).toBe(pathParamCount(tool.path) === 1);
    }
  });

  test("every MCP tool accepts a fully populated input", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse(toolInput(tool.path, tool.method, tool.name)).success).toBe(
        true
      );
    }
  });

  test("MCP tool names and operation ids are unique and non-empty", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    const ids = MCP_TOOLS.map((tool) => tool.operationId);
    expect(new Set(names).size).toBe(MCP_TOOLS.length);
    expect(new Set(ids).size).toBe(MCP_TOOLS.length);
    expect(names.every((name) => /^[a-z0-9_]+$/.test(name))).toBe(true);
  });

  test("a 503 during an MCP call is retried before the tool reports success", async () => {
    const { fetch, calls } = countingFetch([503, 200]);
    const server = createMcpServer(new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 }));
    const result = await server.callTool("load_balancers_list", RG);
    expect(result.isError).toBeUndefined();
    expect(calls()).toBe(2);
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [] }));
  });

  test("an exhausted 429 becomes an isError result carrying the status", async () => {
    const { fetch } = countingFetch([429]);
    const server = createMcpServer(new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 0 }));
    const result = await server.callTool("load_balancer_probes_list", LB);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("a malformed JSON response becomes an isError result", async () => {
    const fetchImpl: FetchLike = async () => new Response("{oops", { status: 200 });
    const server = createMcpServer(new OrchidClient({ fetch: fetchImpl, maxRetries: 0 }));
    const result = await server.callTool("load_balancers_get", LB);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });

  test("an empty DELETE result is serialised as a status envelope", async () => {
    const fetchImpl: FetchLike = async () => new Response(null, { status: 204 });
    const server = createMcpServer(new OrchidClient({ fetch: fetchImpl }));
    const result = await server.callTool("inbound_nat_rules_delete", {
      ...LB,
      inboundNatRuleName: "nat",
    });
    expect(result.isError).toBeUndefined();
    const parsed = JSON.parse(result.content[0]?.text ?? "{}") as { status: number };
    expect(parsed.status).toBe(204);
  });

  test("callTool dispatches every registered tool name", async () => {
    const fetchImpl: FetchLike = async () => json({ value: [] });
    const server = createMcpServer(new OrchidClient({ fetch: fetchImpl }));
    for (const tool of MCP_TOOLS) {
      const result = await server.callTool(tool.name, toolInput(tool.path, tool.method, tool.name));
      expect(result.isError).toBeUndefined();
    }
  });
});

describe("SDK table integrity", () => {
  test("every SDK endpoint is also exposed as an MCP tool with the same method and path", () => {
    const sdk = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    const mcp = new Set(MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`));
    expect([...sdk].sort()).toEqual([...mcp].sort());
    expect(sdk.size).toBe(21);
  });

  test("every endpoint path is scoped under /subscriptions and carries no traversal", () => {
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/subscriptions/{subscriptionId}")).toBe(true);
      expect(endpoint.path).not.toContain("..");
      expect(endpoint.path).not.toContain("//");
    }
  });

  test("the api-version override reaches the URL", async () => {
    let seen = "";
    const fetchImpl: FetchLike = async (input) => {
      seen = new URL(String(input)).searchParams.get("api-version") ?? "";
      return json({ value: [] });
    };
    const client = new OrchidClient({ fetch: fetchImpl });
    await client.probes.list({ ...LB, apiVersion: "2021-05-01" });
    expect(seen).toBe("2021-05-01");
    await client.probes.list(LB);
    expect(seen).toBe("2019-02-01");
  });
});
