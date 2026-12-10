import { z } from "zod";

const PROVISIONING_STATE_VALUES = [
  "NotSpecified",
  "Accepted",
  "Running",
  "Ready",
  "Creating",
  "Created",
  "Deleting",
  "Deleted",
  "Canceled",
  "Failed",
  "Succeeded",
  "Updating",
] as const;

/** Provisioning state shared by registration definitions and assignments. */
export const provisioningStateSchema = z.enum(PROVISIONING_STATE_VALUES).optional();

/** Authorization tuple containing principal id and role definition id. */
export const authorizationSchema = z
  .object({
    principalId: z.string().min(1).describe("Principal id of the security group/service principal/user"),
    roleDefinitionId: z.string().min(1).describe("Role definition identifier granted on the projected subscription"),
  })
  .strict();

/** Plan details for the managed services offer. */
export const planSchema = z
  .object({
    name: z.string().min(1),
    publisher: z.string().min(1),
    product: z.string().min(1),
    version: z.string().min(1),
  })
  .strict();

/** Properties of a registration definition. */
export const registrationDefinitionPropertiesSchema = z
  .object({
    authorizations: z.array(authorizationSchema).min(1).describe("Authorization tuples"),
    description: z.string().optional(),
    managedByTenantId: z.string().min(1).describe("Id of the managedBy tenant"),
    managedByTenantName: z.string().optional(),
    provisioningState: provisioningStateSchema,
    registrationDefinitionName: z.string().optional(),
  })
  .strict();

/** Registration definition request body. */
export const registrationDefinitionBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    plan: planSchema.optional(),
    properties: registrationDefinitionPropertiesSchema.optional(),
    type: z.string().optional(),
  })
  .strict();

/** Registration assignment request body. */
export const registrationAssignmentBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    properties: z
      .object({
        provisioningState: provisioningStateSchema,
        registrationDefinitionId: z.string().min(1).describe("Fully qualified path of the registration definition"),
      })
      .strict()
      .optional(),
    type: z.string().optional(),
  })
  .strict();
