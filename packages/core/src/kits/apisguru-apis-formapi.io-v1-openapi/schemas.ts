/** Strict Zod schema fragments shared by the DocSpring MCP tool table. */
import { z } from "zod";

/** A free-form JSON object payload; keys are strings, values are caller-supplied. */
export const jsonObjectSchema = z.record(z.string(), z.unknown());

/** Strict object helper: unknown keys are always rejected. */
export const obj = <S extends z.ZodRawShape>(shape: S): z.ZodObject<S, "strict"> =>
  z.object(shape).strict();

/** Id string with a human-readable description. */
export const id = (label: string): z.ZodString => z.string().min(1).describe(`${label} id.`);

export const page = z.number().int().min(1).optional();
export const perPage = z.number().int().min(1).max(50).optional();

export const listQueryShape = {
  cursor: z.string().optional(),
  limit: z.number().optional(),
  created_after: z.string().optional(),
  created_before: z.string().optional(),
  type: z.string().optional(),
  include_data: z.boolean().optional(),
};

export const LIST_QUERY_KEYS: readonly string[] = Object.keys(listQueryShape);

export const sourcePdfSchema = z.union([
  obj({
    type: z.enum(["submission", "combined_submission", "template", "custom_file"]),
    id: z.string().min(1),
  }),
  obj({ type: z.literal("url"), url: z.string().url() }),
]);

export const templateDataSchema = obj({
  allow_additional_properties: z.boolean().optional(),
  description: z.string().nullable().optional(),
  editable_submissions: z.boolean().optional(),
  expiration_interval: z.enum(["minutes", "hours", "days"]).optional(),
  expire_after: z.number().optional(),
  expire_submissions: z.boolean().optional(),
  footer_html: z.string().nullable().optional(),
  header_html: z.string().nullable().optional(),
  html: z.string().nullable().optional(),
  name: z.string().nullable().optional(),
  public_submissions: z.boolean().optional(),
  public_web_form: z.boolean().optional(),
  redirect_url: z.string().nullable().optional(),
  scss: z.string().nullable().optional(),
  slack_webhook_url: z.string().nullable().optional(),
  webhook_url: z.string().nullable().optional(),
});

export const dataRequestFieldsSchema = obj({
  auth_phone_number_hash: z.string().nullable().optional(),
  auth_provider: z.string().nullable().optional(),
  auth_second_factor_type: z
    .enum(["none", "phone_number", "totp", "mobile_push", "security_key", "fingerprint"])
    .optional(),
  auth_session_id_hash: z.string().nullable().optional(),
  auth_session_started_at: z.string().nullable().optional(),
  auth_type: z
    .enum(["none", "password", "oauth", "email_link", "phone_number", "ldap", "saml"])
    .optional(),
  auth_user_id_hash: z.string().nullable().optional(),
  auth_username_hash: z.string().nullable().optional(),
  email: z.string().nullable().optional(),
  fields: z.array(z.string()).optional(),
  metadata: jsonObjectSchema.optional(),
  name: z.string().nullable().optional(),
  order: z.number().int().optional(),
});

export const templateSchema = obj({
  name: z.string().min(1),
  document: obj({
    id: z.string().min(1),
    storage: z.literal("cache"),
    metadata: obj({
      filename: z.string().min(1),
      mime_type: z.literal("application/pdf"),
      size: z.number().int().nonnegative(),
    }).optional(),
  }).optional(),
  description: z.string().nullable().optional(),
  html: z.string().nullable().optional(),
  scss: z.string().nullable().optional(),
  header_html: z.string().nullable().optional(),
  footer_html: z.string().nullable().optional(),
  expiration_interval: z.enum(["minutes", "hours", "days"]).optional(),
  expire_after: z.number().optional(),
  expire_submissions: z.boolean().optional(),
  allow_additional_properties: z.boolean().optional(),
  editable_submissions: z.boolean().optional(),
  public_submissions: z.boolean().optional(),
  public_web_form: z.boolean().optional(),
  redirect_url: z.string().nullable().optional(),
  slack_webhook_url: z.string().nullable().optional(),
  webhook_url: z.string().nullable().optional(),
  template_type: z.enum(["pdf", "html"]).optional(),
});
