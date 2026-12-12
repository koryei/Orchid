import { z } from "zod";
import type { OrchidClient } from "./client";
import type {
  CreateLabProperties,
  GalleryImage,
  GetRegionalAvailabilityResponse,
  LabAccount,
  OperationResult,
  PageOf,
} from "./client";
import { GALLERY, LAB_ACCOUNT, P, S, run, type McpTool } from "./mcp-schema";

export function labAccountTools(client: OrchidClient): readonly McpTool[] {
  const bySubscriptionSchema = z
    .object({ subscriptionId: S.subscriptionIdSchema, ...S.listShape, apiVersion: S.apiVersionSchema })
    .strict();
  const operationsGetSchema = z
    .object({
      subscriptionId: S.subscriptionIdSchema,
      locationName: S.locationNameSchema,
      operationName: S.operationNameSchema,
      apiVersion: S.apiVersionSchema,
    })
    .strict();
  const byResourceGroupSchema = z
    .object({
      subscriptionId: S.subscriptionIdSchema,
      resourceGroupName: S.resourceGroupNameSchema,
      ...S.listShape,
      apiVersion: S.apiVersionSchema,
    })
    .strict();
  const accountSchema = z.object({ ...S.accountShape }).strict();
  const accountGetSchema = z.object({ ...S.accountShape, $expand: S.expandSchema }).strict();
  const accountBodySchema = z.object({ ...S.accountShape, body: S.resourceBodySchema }).strict();
  const createLabSchema = z.object({ ...S.accountShape, body: S.createLabPropertiesSchema }).strict();
  const galleryListSchema = z.object({ ...S.accountShape, ...S.listShape }).strict();
  const galleryGetSchema = z.object({ ...S.galleryShape, $expand: S.expandSchema }).strict();
  const galleryBodySchema = z.object({ ...S.galleryShape, body: S.resourceBodySchema }).strict();
  const gallerySchema = z.object({ ...S.galleryShape }).strict();

  const listQuery = (p: { $expand?: string; $filter?: string; $top?: number; $orderby?: string }) => ({
    $expand: p.$expand,
    $filter: p.$filter,
    $top: p.$top,
    $orderby: p.$orderby,
  });

  return [
    {
      name: "lab_accounts_list_by_subscription",
      description: "Lists the lab accounts in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.LabServices/labaccounts",
      operationId: "LabAccounts_ListBySubscription",
      inputSchema: bySubscriptionSchema,
      handler: (input) =>
        run(bySubscriptionSchema, input, async (p): Promise<PageOf<LabAccount>> =>
          client.labAccountsListBySubscription(p.subscriptionId, listQuery(p), { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "operations_get",
      description: "Gets the status of a long running operation by location and operation name.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.LabServices/locations/{locationName}/operations/{operationName}",
      operationId: "Operations_Get",
      inputSchema: operationsGetSchema,
      handler: (input) =>
        run(operationsGetSchema, input, async (p): Promise<OperationResult> =>
          client.operationsGet(p.subscriptionId, p.locationName, p.operationName, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "lab_accounts_list_by_resource_group",
      description: "Lists the lab accounts in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts",
      operationId: "LabAccounts_ListByResourceGroup",
      inputSchema: byResourceGroupSchema,
      handler: (input) =>
        run(byResourceGroupSchema, input, async (p): Promise<PageOf<LabAccount>> =>
          client.labAccountsListByResourceGroup(
            { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName },
            listQuery(p),
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "lab_accounts_get",
      description: "Gets a lab account.",
      method: "GET",
      path: LAB_ACCOUNT,
      operationId: "LabAccounts_Get",
      inputSchema: accountGetSchema,
      handler: (input) =>
        run(accountGetSchema, input, async (p): Promise<LabAccount> =>
          client.labAccountsGet(P.account(p), { $expand: p.$expand }, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "lab_accounts_create_or_update",
      description: "Creates or replaces an existing lab account.",
      method: "PUT",
      path: LAB_ACCOUNT,
      operationId: "LabAccounts_CreateOrUpdate",
      inputSchema: accountBodySchema,
      handler: (input) =>
        run(accountBodySchema, input, async (p): Promise<LabAccount> =>
          client.labAccountsCreateOrUpdate(P.account(p), p.body as LabAccount, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "lab_accounts_update",
      description: "Modifies the properties of a lab account.",
      method: "PATCH",
      path: LAB_ACCOUNT,
      operationId: "LabAccounts_Update",
      inputSchema: accountBodySchema,
      handler: (input) =>
        run(accountBodySchema, input, async (p): Promise<LabAccount> =>
          client.labAccountsUpdate(P.account(p), p.body as LabAccount, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "lab_accounts_delete",
      description: "Deletes a lab account (long running operation).",
      method: "DELETE",
      path: LAB_ACCOUNT,
      operationId: "LabAccounts_Delete",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (p): Promise<void> =>
          client.labAccountsDelete(P.account(p), { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "lab_accounts_create_lab",
      description: "Creates a lab in a lab account with a default environment setting.",
      method: "POST",
      path: `${LAB_ACCOUNT}/createLab`,
      operationId: "LabAccounts_CreateLab",
      inputSchema: createLabSchema,
      handler: (input) =>
        run(createLabSchema, input, async (p): Promise<void> =>
          client.labAccountsCreateLab(P.account(p), p.body as CreateLabProperties, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "lab_accounts_get_regional_availability",
      description: "Gets regional availability information for each size category of a lab account.",
      method: "POST",
      path: `${LAB_ACCOUNT}/getRegionalAvailability`,
      operationId: "LabAccounts_GetRegionalAvailability",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (p): Promise<GetRegionalAvailabilityResponse> =>
          client.labAccountsGetRegionalAvailability(P.account(p), { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "gallery_images_list",
      description: "Lists the gallery images of a lab account.",
      method: "GET",
      path: `${LAB_ACCOUNT}/galleryimages`,
      operationId: "GalleryImages_List",
      inputSchema: galleryListSchema,
      handler: (input) =>
        run(galleryListSchema, input, async (p): Promise<PageOf<GalleryImage>> =>
          client.galleryImagesList(P.account(p), listQuery(p), { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "gallery_images_get",
      description: "Gets a gallery image of a lab account.",
      method: "GET",
      path: GALLERY,
      operationId: "GalleryImages_Get",
      inputSchema: galleryGetSchema,
      handler: (input) =>
        run(galleryGetSchema, input, async (p): Promise<GalleryImage> =>
          client.galleryImagesGet(
            { ...P.account(p), galleryImageName: p.galleryImageName },
            { $expand: p.$expand },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "gallery_images_create_or_update",
      description: "Creates or replaces an existing gallery image.",
      method: "PUT",
      path: GALLERY,
      operationId: "GalleryImages_CreateOrUpdate",
      inputSchema: galleryBodySchema,
      handler: (input) =>
        run(galleryBodySchema, input, async (p): Promise<GalleryImage> =>
          client.galleryImagesCreateOrUpdate(
            { ...P.account(p), galleryImageName: p.galleryImageName },
            p.body as GalleryImage,
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "gallery_images_update",
      description: "Modifies the properties of a gallery image.",
      method: "PATCH",
      path: GALLERY,
      operationId: "GalleryImages_Update",
      inputSchema: galleryBodySchema,
      handler: (input) =>
        run(galleryBodySchema, input, async (p): Promise<GalleryImage> =>
          client.galleryImagesUpdate(
            { ...P.account(p), galleryImageName: p.galleryImageName },
            p.body as GalleryImage,
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "gallery_images_delete",
      description: "Deletes a gallery image.",
      method: "DELETE",
      path: GALLERY,
      operationId: "GalleryImages_Delete",
      inputSchema: gallerySchema,
      handler: (input) =>
        run(gallerySchema, input, async (p): Promise<void> =>
          client.galleryImagesDelete(
            { ...P.account(p), galleryImageName: p.galleryImageName },
            { apiVersion: p.apiVersion }
          )
        ),
    },
  ];
}
