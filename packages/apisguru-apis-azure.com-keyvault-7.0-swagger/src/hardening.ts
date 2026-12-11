import { z } from "zod";
import { encodePathSegment, isPollutingKey, sanitizeJson, type EndpointSpec } from "./client";

/** Longest single string accepted by an MCP input schema. */
export const MAX_STRING_LENGTH = 4096;
/** Longest path parameter accepted by an MCP input schema. */
export const MAX_PATH_PARAM_LENGTH = 256;
/** Highest number of keys accepted in one MCP object input. */
export const MAX_OBJECT_KEYS = 64;

/** A non-empty, bounded path parameter with no control characters. */
export const safePathParam = z
  .string()
  .min(1)
  .max(MAX_PATH_PARAM_LENGTH)
  .refine((value: string): boolean => !/[\u0000-\u001f\u007f\\]/.test(value), {
    message: "Path parameter contains illegal characters",
  });

/** A bounded free-form string. */
export const safeText = z.string().max(MAX_STRING_LENGTH);

/** Refuse objects whose own keys could poison a prototype. */
export const noPollutingKeys = z
  .record(z.string(), z.unknown())
  .refine((value: Record<string, unknown>): boolean => Object.keys(value).every((key) => !isPollutingKey(key)), {
    message: "Prototype pollution blocked",
  });

/** A JSON body bounded in depth, size and key safety. */
export const safeBody = z
  .unknown()
  .refine(
    (value: unknown): boolean => {
      if (value === undefined) {
        return true;
      }
      try {
        sanitizeJson(value);
        return true;
      } catch {
        return false;
      }
    },
    { message: "Unsafe JSON body" }
  );

/** Resolve the request path for an operation, encoding every segment. */
export function resolvePath(spec: EndpointSpec, input: Record<string, unknown>, pathKey: (t: string) => string): string {
  return spec.path.replace(/\{([^}]+)\}/g, (_match: string, template: string): string => {
    const value = input[pathKey(template)];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${template}`);
    }
    return encodePathSegment(String(value));
  });
}
