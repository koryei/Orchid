/**
 * Hardened MCP entry points.
 *
 * Wraps the generated MCP tool surface with input screening (prototype
 * pollution, deep nesting, oversized payloads) and provides linear-time,
 * length-bounded Zod primitives so a hostile schema input can never trigger
 * catastrophic backtracking.
 */
import { z } from "zod";
import { CodePipelineClient, type JsonObject } from "./client";
import { callTool } from "./mcp";
import { MAX_PAYLOAD_CHARS, isSafeJson } from "./safety";
import { assertSafeToolInput } from "./secure";

/** Upper bound accepted for one MCP tool input, in characters. */
export const MAX_TOOL_INPUT_CHARS = MAX_PAYLOAD_CHARS;

/** Resource ARN schema with a bounded length and a linear-time pattern. */
export const safeArnSchema = z
  .string()
  .max(256)
  .regex(/^arn:aws[a-z-]*:codepipeline:[a-z0-9-]+:[0-9]{12}:[A-Za-z0-9._/@-]+$/)
  .describe("ARN of a CodePipeline resource, at most 256 characters.");

/** Free-form JSON object schema that refuses polluted or deeply nested input. */
export const safeJsonObjectSchema = z
  .record(z.string(), z.unknown())
  .refine(isSafeJson, {
    message: "JSON object must be bounded, acyclic and free of prototype-polluting keys",
  })
  .describe("Free-form JSON object passed through to the service.");

/**
 * Screens `input` and then dispatches it to the named MCP tool.
 *
 * @throws Error when the input is unbounded, too deep or pollutes prototypes.
 */
export async function safeCallTool(
  name: string,
  input: JsonObject,
  client?: CodePipelineClient
): Promise<unknown> {
  assertSafeToolInput(input);
  return callTool(name, input, client);
}
