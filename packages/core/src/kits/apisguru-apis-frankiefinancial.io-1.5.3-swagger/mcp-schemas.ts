/**
 * Zod primitives and parameter shapes reused across the MCP tool catalogue.
 */
import { z } from "zod";

/** Zod object shape of one tool's input. */
export type Shape = Record<string, z.ZodTypeAny>;

const MAX_TEXT = 512;
const MAX_BODY_DEPTH = 12;
const MAX_BODY_NODES = 2_000;
const MAX_BODY_KEYS = 200;
const MAX_BODY_BYTES = 262_144;
const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const PRINTABLE_RE = /^[^\u0000-\u001f\u007f]*$/;
const PATH_ID_RE = /^[A-Za-z0-9 _:@+=.,-]+$/;
const CHECK_TYPE_RE = /^[a-z0-9_]+(,[a-z0-9_]+)*$/;

function bodyIssues(value: unknown): string[] {
  const issues: string[] = [];
  let nodes = 0;
  const walk = (node: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > MAX_BODY_NODES) {
      issues.push("body has too many values");
      return;
    }
    if (depth > MAX_BODY_DEPTH) {
      issues.push("body is nested too deeply");
      return;
    }
    if (node === null || typeof node !== "object") {
      return;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        walk(item, depth + 1);
      }
      return;
    }
    const entries = Object.entries(node as Record<string, unknown>);
    if (entries.length > MAX_BODY_KEYS) {
      issues.push("body object has too many keys");
    }
    for (const [key, entry] of entries) {
      if (UNSAFE_KEYS.has(key)) {
        issues.push("body contains a forbidden prototype key");
      }
      walk(entry, depth + 1);
    }
  };
  walk(value, 0);
  if (issues.length === 0 && JSON.stringify(value).length > MAX_BODY_BYTES) {
    issues.push("body is too large");
  }
  return issues;
}

/** Bounded JSON object body with prototype-key, size and depth guards. */
export const jsonObject: z.ZodTypeAny = z.record(z.unknown()).superRefine((value, ctx) => {
  for (const message of bodyIssues(value)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message });
  }
});

/** A short printable string field. */
export const boundedText = (label: string): z.ZodString =>
  z
    .string()
    .max(MAX_TEXT)
    .regex(PRINTABLE_RE, { message: `${label} must not contain control characters` })
    .describe(label);

/** The `background` flag accepted by every tool. */
export const backgroundField = z
  .boolean()
  .optional()
  .describe("Run the call in the background and return a 202 acceptance with a requestId.");

/** A bounded, traversal-free path identifier. */
export function pathId(label: string, description: string): z.ZodTypeAny {
  return z
    .string()
    .min(1)
    .max(128)
    .regex(PATH_ID_RE, { message: `${label} contains an unsafe path sequence` })
    .refine((value) => !value.includes("..") && value !== ".", {
      message: `${label} contains an unsafe path sequence`,
    })
    .describe(description);
}

export const entityIdParam = pathId("entityId", "The entityId returned by an earlier /entity call.");
export const documentIdParam = pathId("documentId", "The documentId returned by an earlier /document call.");
export const requestIdParam = pathId("requestId", "The requestId returned in a 202 acceptance response.");
export const checkIdParam = pathId("checkId", "The checkId returned from an earlier verify call.");
export const checkClassParam = z.enum(["pro", "bcro", "fraudlist"]).describe("The check class the action applies to.");
export const checkClassIdParam = pathId("checkClassId", "A PRO/BCRO class ID or a fraudlist source name.");
export const otherIdParam = pathId("otherId", "A second entityId used for duplicate resolution.");
export const checkTypeParam = z
  .string()
  .min(1)
  .max(256)
  .regex(CHECK_TYPE_RE, { message: "checkType must be comma separated lowercase check names" })
  .describe("Comma separated check types, e.g. profile or two_plus,id.");
export const resultLevelParam = z.enum(["simple", "summary", "full"]).describe("How much detail to return.");

export const checkTypeQuery = z
  .union([z.string().min(1).max(256).regex(CHECK_TYPE_RE), z.array(z.string().min(1).max(64)).max(32).min(1)])
  .optional()
  .describe("Comma separated (or array of) check types to run.");
export const entityCategoriesQuery = z
  .array(z.string().min(1).max(64))
  .max(32)
  .optional()
  .describe("Entity categories to check, e.g. organisation, ubos, officers, all.");
export const summaryFullLevelQuery = z.enum(["summary", "full"]).optional().describe("Result detail level.");

export const updateFlagsQuery: Shape = {
  noInvalidate: z.boolean().optional().describe("Disable check result invalidation for this update."),
};

export const utilityCompareQuery: Shape = {
  planLimit: z.number().int().positive().max(1_000).optional().describe("Maximum number of plans to return."),
};

export const pushToMobileQuery: Shape = {
  nopush: z.boolean().optional().describe("Do not send the SMS/email link; the caller delivers it."),
};

/** The `status` query field of the single check-class update. */
export const checkStatusQuery = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-z_]+$/, { message: "status must be a lowercase status name" })
  .describe("The new status, e.g. true_positive, false_positive or stale.");

/** The `phase` query field of the update push-to-mobile call. */
export const phaseQuery = z.number().int().min(0).max(10).optional().describe("Push to mobile phase; 2 skips detail capture.");
