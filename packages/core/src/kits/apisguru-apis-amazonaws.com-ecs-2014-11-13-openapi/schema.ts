/**
 * Zod schema fragments for the MCP tool catalogue.
 *
 * Each tool's input schema is generated from a compact field table
 * (`mcp-rows.ts`) instead of being typed out by hand: a row lists fields as
 * `name:kind` with a `!`, `?` or `*` cardinality suffix.
 */
import { z } from "zod";
import { withinPayloadLimits } from "./security";

/** Free-form nested object, bounded against hostile deep-nesting or size. */
const nested = z
  .record(z.unknown())
  .refine(withinPayloadLimits, "Nested payload exceeds depth, size or key limits");

const short = (max: number): z.ZodString => z.string().min(1).max(max);

const tags = z
  .array(z.object({ key: z.string().max(128).optional(), value: z.string().max(256).optional() }).strict())
  .max(50);

/** Registry of field kinds addressable from the row table. */
const KINDS: Readonly<Record<string, z.ZodTypeAny>> = {
  id: short(2048),
  name: short(255),
  arn: short(2048),
  str32: short(32),
  str64: short(64),
  str128: short(128),
  str255: short(255),
  str256: short(256),
  str512: short(512),
  str1024: short(1024),
  str2048: short(2048),
  str8192: short(8192),
  str16384: short(16384),
  list: z.array(short(2048)),
  list1: z.array(short(2048)).min(1),
  tags,
  tags1: tags.min(1),
  tagKeys: z.array(short(128)).min(1),
  bool: z.boolean(),
  int: z.number().int().min(0),
  intSigned: z.number().int(),
  intMax2880: z.number().int().min(0).max(2880),
  pos: z.number().int().min(1),
  nested,
  nested1: z.array(nested).min(1),
  maxResults: z.number().int().min(1).max(100),
  nextToken: short(1024),
  include: z.array(short(64)).max(32),
  launch: z.enum(["EC2", "FARGATE", "EXTERNAL", "MANAGED_INSTANCES"]),
  sched: z.enum(["REPLICA", "DAEMON"]),
  propagate: z.enum(["TASK_DEFINITION", "SERVICE", "NONE"]),
  azr: z.enum(["ENABLED", "DISABLED"]),
  ciStatus: z.enum(["ACTIVE", "DRAINING", "REGISTERING", "DEREGISTERING", "REGISTRATION_FAILED"]),
  ciUpdateStatus: z.enum(["ACTIVE", "DRAINING"]),
  familyStatus: z.enum(["ACTIVE", "INACTIVE", "ALL"]),
  tdStatus: z.enum(["ACTIVE", "INACTIVE", "DELETE_IN_PROGRESS"]),
  sort: z.enum(["ASC", "DESC"]),
  desiredStatus: z.enum(["RUNNING", "PENDING", "STOPPED"]),
  targetType: z.enum(["container-instance"]),
  networkMode: z.enum(["bridge", "host", "awsvpc", "none"]),
  pidMode: z.enum(["host", "task"]),
  ipcMode: z.enum(["host", "task", "none"]),
};

/** Shape of one generated object schema. */
export type FieldShape = Record<string, z.ZodTypeAny>;

/**
 * Turn one `name:kind<modifier>` token into a schema entry.
 *
 * `!` is required, `?` is optional and `*` is an optional array.
 */
function entry(token: string): readonly [string, z.ZodTypeAny] {
  const at = token.indexOf(":");
  const key = token.slice(0, at);
  const rest = token.slice(at + 1);
  const last = rest.slice(-1);
  const modifier = last === "?" || last === "*" ? last : "!";
  const kind = modifier === "!" ? rest : rest.slice(0, -1);
  const base = KINDS[kind];
  if (base === undefined) {
    throw new Error(`Unknown schema kind: ${kind}`);
  }
  if (modifier === "*") {
    return [key, z.array(base).optional()];
  }
  return [key, modifier === "?" ? base.optional() : base];
}

/** Build the strict object schema of one tool from its compact field list. */
export function shapeOf(fields: string): FieldShape {
  const shape: FieldShape = {};
  for (const token of fields.split(",")) {
    const trimmed = token.trim();
    if (!trimmed) {
      continue;
    }
    const [key, schema] = entry(trimmed);
    shape[key] = schema;
  }
  return shape;
}

/** Strict Zod object schema for a field list (unknown keys are rejected). */
export function schemaOf(fields: string): z.ZodTypeAny {
  return z.object(shapeOf(fields)).strict();
}
