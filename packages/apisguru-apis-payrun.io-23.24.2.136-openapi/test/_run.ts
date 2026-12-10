/**
 * Surface summary helper: `bun run test/_run.ts`.
 * Prints the operation and MCP tool counts without contacting the network.
 */
import { OPERATION_DESCRIPTORS, DEFAULT_BASE_URL } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

const byMethod = new Map<string, number>();
for (const op of OPERATION_DESCRIPTORS) {
  byMethod.set(op.method, (byMethod.get(op.method) ?? 0) + 1);
}

console.log(
  JSON.stringify(
    {
      baseUrl: DEFAULT_BASE_URL,
      operations: OPERATION_DESCRIPTORS.length,
      tools: MCP_TOOLS.length,
      byMethod: Object.fromEntries([...byMethod.entries()].sort()),
    },
    null,
    2
  )
);
