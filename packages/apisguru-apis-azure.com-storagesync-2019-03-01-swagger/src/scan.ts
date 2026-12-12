/**
 * Hostile-input rules applied to MCP tool input after Zod has accepted it.
 *
 * Zod enforces shape and types; this pass enforces the security properties
 * that would otherwise need `.refine` wrappers (which destroy the generic
 * inference that keeps every tool handler type-safe).
 */
import * as G from "./guard";
import { MAX_DEPTH, MAX_NODES, MAX_TEXT, PATH_KEYS } from "./limits";

/** Rules for one tool's parsed input. */
export const INPUT_RULES: G.PayloadRules = {
  pathKeys: PATH_KEYS,
  maxText: MAX_TEXT,
  maxDepth: MAX_DEPTH,
  maxNodes: MAX_NODES,
};

/** Problem description for hostile parsed input, or `null` when it is safe. */
export function scanToolInput(input: unknown): string | null {
  return G.scanPayload(input, INPUT_RULES);
}
