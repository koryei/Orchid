import type { z } from "zod";
import type { OrchidClient } from "./client";

/** One table-driven MCP tool: metadata, schema and SDK executor. */
export interface ToolRow {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly schema: z.ZodTypeAny;
  readonly execute: (client: OrchidClient, input: Record<string, unknown>) => Promise<unknown>;
}
