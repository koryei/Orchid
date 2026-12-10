import { z } from "zod";

/** Zod schema for the `SendEvent` request body. */
export const sendEventSchema = z
  .object({
    roomIdentifier: z
      .string()
      .min(1)
      .max(128)
      .regex(/^arn:aws:ivschat:[a-z0-9-]+:[0-9]+:room\/[a-zA-Z0-9-]+$/)
      .describe("ARN of the room that receives the event"),
    eventName: z.string().min(1).max(100).describe("Application-defined event name"),
    attributes: z
      .record(z.string(), z.string())
      .optional()
      .describe("Metadata attached to the event (1 KB maximum)"),
  })
  .strict();

/** Inferred `SendEvent` request payload. */
export type SendEventInput = z.infer<typeof sendEventSchema>;
