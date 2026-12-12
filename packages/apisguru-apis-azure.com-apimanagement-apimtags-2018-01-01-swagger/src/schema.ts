/**
 * A tiny precompiled validator layer in front of Zod.
 *
 * Every MCP tool schema is still a real Zod schema (it produces the error
 * messages and the parsed output), but the hot path of a valid call is decided
 * by a flat, allocation-light check that is built once per schema. The check is
 * deliberately conservative: when it is not certain a value is valid it says
 * `false` and Zod decides, so a fast path can never accept input Zod rejects.
 */
import type { z } from "zod";

/** One precompiled field check. */
export interface FieldSpec {
  readonly required: boolean;
  readonly test: (value: unknown) => boolean;
}

/** A compiled object check: allowed names, their specs and required count. */
interface Compiled {
  readonly names: readonly string[];
  readonly specs: readonly FieldSpec[];
  readonly required: number;
}

function isRecord(input: unknown): input is Record<string, unknown> {
  return input !== null && typeof input === "object" && !Array.isArray(input);
}

function compile(fields: Record<string, FieldSpec>): Compiled {
  const names: string[] = [];
  const specs: FieldSpec[] = [];
  let required = 0;
  for (const name of Object.keys(fields)) {
    const spec = fields[name];
    if (!spec) {
      continue;
    }
    names.push(name);
    specs.push(spec);
    if (spec.required) {
      required += 1;
    }
  }
  return { names, specs, required };
}

/**
 * Wrap a Zod object schema with a precompiled fast path. The returned value is
 * the same Zod type (structurally) with `safeParse`/`parse` short-circuited for
 * input the compiled check accepts.
 */
export function fastObject<S extends z.ZodTypeAny>(schema: S, fields: Record<string, FieldSpec>): S {
  const { names, specs, required } = compile(fields);
  const allowed = new Set(names);
  const check = (input: unknown): boolean => {
    if (!isRecord(input)) {
      return false;
    }
    let present = 0;
    for (let index = 0; index < names.length; index += 1) {
      const name = names[index] ?? "";
      const value = input[name];
      if (value === undefined) {
        const spec = specs[index];
        if (!spec || spec.required) {
          return false;
        }
        continue;
      }
      const spec = specs[index];
      if (!spec || !spec.test(value)) {
        return false;
      }
      present += 1;
    }
    if (present < required) {
      return false;
    }
    let total = 0;
    for (const key in input) {
      if (!allowed.has(key)) {
        return false;
      }
      total += 1;
    }
    return total === present;
  };
  const wrapper = {
    safeParse: (input: unknown) =>
      check(input) ? { success: true, data: input } : schema.safeParse(input),
    parse: (input: unknown) => (check(input) ? input : schema.parse(input)),
  };
  return wrapper as unknown as S;
}
