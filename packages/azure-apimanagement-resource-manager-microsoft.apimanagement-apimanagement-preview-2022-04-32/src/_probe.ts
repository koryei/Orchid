import { z } from "zod";

/** A bounded, control-character-free, traversal-free identifier schema. */
function identifier(pattern: RegExp, max: number, description: string): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(max)
    .regex(pattern)
    .refine((value) => !/(?:\.\.|[/\\@?%#])/.test(value), {
      message: "Identifier must not contain traversal characters",
    })
    .describe(description);
}

/** A bounded free-text schema that can not carry CRLF or other control bytes. */
function plainText(max: number, description: string, min = 0): z.ZodType<string> {
  return z
    .string()
    .min(min)
    .max(max)
    .refine((value) => !/[\u0000-\u001f\u007f]/.test(value), {
      message: "Value must not contain control characters",
    })
    .describe(description);
}
