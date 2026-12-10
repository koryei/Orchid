import { describe, expect, test } from "bun:test";
import { MCP_TOOLS } from "../src/mcp";

const pathFor = (toolPath: string): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const match of toolPath.matchAll(/\{([^}]+)\}/g)) out[match[1] as string] = "x";
  return out;
};

const tool = (operationId: string) => {
  const found = MCP_TOOLS.find((t) => t.operationId === operationId);
  if (!found) throw new Error(`missing tool ${operationId}`);
  return found;
};

describe("MCP query validation", () => {
  test("direction enum rejects unknown values and accepts valid ones", () => {
    const t = tool("get_edge_resource");
    const base = { path: pathFor(t.path) };
    expect(t.inputSchema.safeParse({ ...base, query: { direction: "OUTGOING" } }).success).toBe(true);
    expect(t.inputSchema.safeParse({ ...base, query: { direction: "SIDEWAYS" } }).success).toBe(false);
  });

  test("graph_type enum rejects unknown values", () => {
    const t = tool("get_ontology_term_graph");
    const base = { path: pathFor(t.path) };
    expect(t.inputSchema.safeParse({ ...base, query: { graph_type: "topology_graph" } }).success).toBe(true);
    expect(t.inputSchema.safeParse({ ...base, query: { graph_type: "bogus" } }).success).toBe(false);
  });

  test("metric enum rejects unknown values", () => {
    const t = tool("get_sim_search");
    expect(t.inputSchema.safeParse({ query: { metric: "jaccard" } }).success).toBe(true);
    expect(t.inputSchema.safeParse({ query: { metric: "cosine" } }).success).toBe(false);
  });

  test("array parameters accept lists of strings", () => {
    const t = tool("get_entity_set_homologs");
    expect(t.inputSchema.safeParse({ query: { subject: ["NCBIGene:1", "NCBIGene:2"] } }).success).toBe(true);
    expect(t.inputSchema.safeParse({ query: { subject: "NCBIGene:1" } }).success).toBe(false);
  });

  test("integer parameters reject non-integers", () => {
    const t = tool("get_association_by_subject_category_search");
    const base = { path: pathFor(t.path) };
    expect(t.inputSchema.safeParse({ ...base, query: { rows: 10 } }).success).toBe(true);
    expect(t.inputSchema.safeParse({ ...base, query: { rows: 1.5 } }).success).toBe(false);
  });
});
