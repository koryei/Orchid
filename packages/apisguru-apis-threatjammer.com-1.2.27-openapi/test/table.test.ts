import { describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
}

function recordingFetch(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({ url: String(input), method: init?.method ?? "GET" });
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const UUID = "8f14e45f-ceea-467f-a1d0-4f0c2b1a9a01";

/** Candidate sample values tried in order until the schema accepts one. */
const CANDIDATES: readonly unknown[] = [
  UUID,
  new Blob(["1.1.1.1"]),
  15169,
  "HOURLY",
  "1H",
  "pass",
  "ACTIVE",
  "iana",
  "assigned",
  "ALL",
  "JSON",
  "cidr",
  "address",
  "example",
  { name: "list" },
  ["1.1.1.1"],
];

type Field = { safeParse(value: unknown): { success: boolean } };

function shapeOf(tool: (typeof MCP_TOOLS)[number]): Record<string, Field> {
  const schema = tool.inputSchema;
  if (schema instanceof Object && "shape" in schema) {
    return (schema as unknown as { shape: Record<string, Field> }).shape;
  }
  return {};
}

function sampleInput(tool: (typeof MCP_TOOLS)[number]): Record<string, unknown> | null {
  const input: Record<string, unknown> = {};
  for (const [key, field] of Object.entries(shapeOf(tool))) {
    if (field.safeParse(undefined).success) {
      continue;
    }
    const accepted = CANDIDATES.find((candidate) => field.safeParse(candidate).success);
    if (accepted === undefined) {
      return null;
    }
    input[key] = accepted;
  }
  return input;
}

describe("tool table parity", () => {
  test("every SDK endpoint has exactly one tool and every tool one endpoint", () => {
    const sdk = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    const tools = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(tools).toEqual(sdk);
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
  });

  test("every tool schema is strict and rejects unknown fields", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpected_field: true }).success).toBe(false);
      expect(typeof tool.handler).toBe("function");
      expect(tool.operationId.length).toBeGreaterThan(0);
      expect(tool.description.length).toBeGreaterThan(0);
    }
  });

  test("every tool dispatches to its own path template", async () => {
    const exercised: string[] = [];
    for (const tool of MCP_TOOLS) {
      const input = sampleInput(tool);
      expect(input).not.toBeNull();
      if (input === null) {
        continue;
      }
      const { fetch, calls } = recordingFetch();
      const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
      const result = await server.callTool(tool.name, input);
      expect(result.isError).toBeUndefined();
      expect(calls).toHaveLength(1);
      expect(calls[0]?.method).toBe(tool.method);
      const pathname = new URL(calls[0]?.url ?? "").pathname;
      const template = tool.path.replace(/\{[^}]+\}/g, "[^/]+");
      expect(new RegExp(`^${template}$`).test(pathname)).toBe(true);
      exercised.push(tool.name);
    }
    expect(exercised.length).toBe(MCP_TOOLS.length);
  });

  test("required parameters are enforced before any HTTP call", async () => {
    const { fetch, calls } = recordingFetch();
    const server = createMcpServer(new OrchidClient({ fetch }));
    let checked = 0;
    for (const tool of MCP_TOOLS) {
      const required = Object.entries(shapeOf(tool)).filter(([, field]) => !field.safeParse(undefined).success);
      if (required.length === 0) {
        continue;
      }
      checked += 1;
      const result = await server.callTool(tool.name, {});
      expect(result.isError).toBe(true);
    }
    expect(checked).toBeGreaterThan(0);
    expect(calls).toHaveLength(0);
  });
});
