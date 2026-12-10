/**
 * Operation table for the Google Play Android Developer API (v3).
 *
 * Every entry mirrors one `(METHOD, path)` pair of the OpenAPI document.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly summary: string;
}

/** HTTP verbs understood by the SDK. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** Path parameter names of an operation template, in order of appearance. */
export function pathParams(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** Substitute `{name}` placeholders; throws when a required value is missing. */
export function fillPath(template: string, values: Record<string, string | number | undefined>): string {
  let out = template;
  for (const name of pathParams(template)) {
    const raw = values[name];
    if (raw === undefined || raw === null || String(raw).length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    out = out.split(`{${name}}`).join(encodeURIComponent(String(raw)));
  }
  return out;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: "/androidpublisher/v3/applications/internalappsharing/{packageName}/artifacts/apk",
    operationId: "androidpublisher.internalappsharingartifacts.uploadapk",
    summary: "Uploads an APK to internal app sharing.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/applications/internalappsharing/{packageName}/artifacts/bundle",
    operationId: "androidpublisher.internalappsharingartifacts.uploadbundle",
    summary: "Uploads an app bundle to internal app sharing.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/applications/{packageName}/appRecoveries",
    operationId: "androidpublisher.apprecovery.create",
    summary: "Create an app recovery action with recovery status as DRAFT.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/applications/{packageName}/appRecoveries/{appRecoveryId}:addTargeting",
    operationId: "androidpublisher.apprecovery.addTargeting",
    summary: "Incrementally update targeting for a recovery action.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/applications/{packageName}/appRecoveries/{appRecoveryId}:cancel",
    operationId: "androidpublisher.apprecovery.cancel",
    summary: "Cancel an already executing app recovery action.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/applications/{packageName}/appRecoveries/{appRecoveryId}:deploy",
    operationId: "androidpublisher.apprecovery.deploy",
    summary: "Deploy an already created app recovery action with recovery status DRAFT.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/applications/{packageName}/dataSafety",
    operationId: "androidpublisher.applications.dataSafety",
    summary: "Writes the Safety Labels declaration of an app.",
  },
  {
    method: "GET",
    path: "/androidpublisher/v3/applications/{packageName}/deviceTierConfigs",
    operationId: "androidpublisher.applications.deviceTierConfigs.list",
    summary: "Returns created device tier configs, ordered by descending creation time.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/applications/{packageName}/deviceTierConfigs",
    operationId: "androidpublisher.applications.deviceTierConfigs.create",
    summary: "Creates a new device tier config for an app.",
  },
  {
    method: "GET",
    path: "/androidpublisher/v3/applications/{packageName}/deviceTierConfigs/{deviceTierConfigId}",
    operationId: "androidpublisher.applications.deviceTierConfigs.get",
    summary: "Returns a particular device tier config.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/applications/{packageName}/edits",
    operationId: "androidpublisher.edits.insert",
    summary: "Creates a new edit for an app.",
  },
  {
    method: "DELETE",
    path: "/androidpublisher/v3/applications/{packageName}/edits/{editId}",
    operationId: "androidpublisher.edits.delete",
    summary: "Deletes an app edit.",
  },
  {
    method: "GET",
    path: "/androidpublisher/v3/applications/{packageName}/edits/{editId}",
    operationId: "androidpublisher.edits.get",
    summary: "Gets an app edit.",
  },
  {
    method: "GET",
    path: "/androidpublisher/v3/applications/{packageName}/edits/{editId}/apks",
    operationId: "androidpublisher.edits.apks.list",
    summary: "Lists all current APKs of the app and edit.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/applications/{packageName}/edits/{editId}/apks",
    operationId: "androidpublisher.edits.apks.upload",
    summary: "Uploads an APK and adds to the current edit.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/applications/{packageName}/edits/{editId}/apks/externallyHosted",
    operationId: "androidpublisher.edits.apks.addexternallyhosted",
    summary: "Creates a new APK hosted at an external URL.",
  },
  {
    method: "POST",
    path:
      "/androidpublisher/v3/applications/{packageName}/edits/{editId}/apks/{apkVersionCode}/deobfuscationFiles/{deobfuscationFileType}",
    operationId: "androidpublisher.edits.deobfuscationfiles.upload",
    summary: "Uploads a new deobfuscation file and attaches to the specified APK.",
  },
  {
    method: "GET",
    path:
      "/androidpublisher/v3/applications/{packageName}/edits/{editId}/apks/{apkVersionCode}/expansionFiles/{expansionFileType}",
    operationId: "androidpublisher.edits.expansionfiles.get",
    summary: "Fetches the expansion file configuration for the specified APK.",
  },
  {
    method: "PATCH",
    path:
      "/androidpublisher/v3/applications/{packageName}/edits/{editId}/apks/{apkVersionCode}/expansionFiles/{expansionFileType}",
    operationId: "androidpublisher.edits.expansionfiles.patch",
    summary: "Patches the APK's expansion file configuration.",
  },
  {
    method: "POST",
    path:
      "/androidpublisher/v3/applications/{packageName}/edits/{editId}/apks/{apkVersionCode}/expansionFiles/{expansionFileType}",
    operationId: "androidpublisher.edits.expansionfiles.upload",
    summary: "Uploads a new expansion file and attaches to the specified APK.",
  },
  {
    method: "PUT",
    path:
      "/androidpublisher/v3/applications/{packageName}/edits/{editId}/apks/{apkVersionCode}/expansionFiles/{expansionFileType}",
    operationId: "androidpublisher.edits.expansionfiles.update",
    summary: "Updates the APK's expansion file configuration.",
  },
  {
    method: "GET",
    path: "/androidpublisher/v3/applications/{packageName}/edits/{editId}/bundles",
    operationId: "androidpublisher.edits.bundles.list",
    summary: "Lists all current Android App Bundles of the app and edit.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/applications/{packageName}/edits/{editId}/bundles",
    operationId: "androidpublisher.edits.bundles.upload",
    summary: "Uploads a new Android App Bundle to this edit.",
  },
  {
    method: "GET",
    path: "/androidpublisher/v3/applications/{packageName}/edits/{editId}/countryAvailability/{track}",
    operationId: "androidpublisher.edits.countryavailability.get",
    summary: "Gets country availability.",
  },
  {
    method: "GET",
    path: "/androidpublisher/v3/applications/{packageName}/edits/{editId}/details",
    operationId: "androidpublisher.edits.details.get",
    summary: "Gets details of an app.",
  },
  {
    method: "PATCH",
    path: "/androidpublisher/v3/applications/{packageName}/edits/{editId}/details",
    operationId: "androidpublisher.edits.details.patch",
    summary: "Patches details of an app.",
  },
  {
    method: "PUT",
    path: "/androidpublisher/v3/applications/{packageName}/edits/{editId}/details",
    operationId: "androidpublisher.edits.details.update",
    summary: "Updates details of an app.",
  },
  {
    method: "DELETE",
    path: "/androidpublisher/v3/applications/{packageName}/edits/{editId}/listings",
    operationId: "androidpublisher.edits.listings.deleteall",
    summary: "Deletes all store listings.",
  },
  {
    method: "GET",
    path: "/androidpublisher/v3/applications/{packageName}/edits/{editId}/listings",
    operationId: "androidpublisher.edits.listings.list",
    summary: "Lists all localized store listings.",
  },
  {
    method: "DELETE",
    path: "/androidpublisher/v3/applications/{packageName}/edits/{editId}/listings/{language}",
    operationId: "androidpublisher.edits.listings.delete",
    summary: "Deletes a localized store listing.",
  },
  {
    method: "GET",
    path: "/androidpublisher/v3/applications/{packageName}/edits/{editId}/listings/{language}",
    operationId: "androidpublisher.edits.listings.get",
    summary: "Gets a localized store listing.",
  },
  {
    method: "PATCH",
    path: "/androidpublisher/v3/applications/{packageName}/edits/{editId}/listings/{language}",
    operationId: "androidpublisher.edits.listings.patch",
    summary: "Patches a localized store listing.",
  },
  {
    method: "PUT",
    path: "/androidpublisher/v3/applications/{packageName}/edits/{editId}/listings/{language}",
    operationId: "androidpublisher.edits.listings.update",
    summary: "Creates or updates a localized store listing.",
  },
  {
    method: "DELETE",
    path: "/androidpublisher/v3/applications/{packageName}/edits/{editId}/listings/{language}/{imageType}",
    operationId: "androidpublisher.edits.images.deleteall",
    summary: "Deletes all images for the specified language and image type.",
  },
  {
    method: "GET",
    path: "/androidpublisher/v3/applications/{packageName}/edits/{editId}/listings/{language}/{imageType}",
    operationId: "androidpublisher.edits.images.list",
    summary: "Lists all images for the specified language and image type.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/applications/{packageName}/edits/{editId}/listings/{language}/{imageType}",
    operationId: "androidpublisher.edits.images.upload",
    summary: "Uploads an image of the specified language and image type.",
  },
  {
    method: "DELETE",
    path: "/androidpublisher/v3/applications/{packageName}/edits/{editId}/listings/{language}/{imageType}/{imageId}",
    operationId: "androidpublisher.edits.images.delete",
    summary: "Deletes the image (specified by id) from the edit.",
  },
  {
    method: "GET",
    path: "/androidpublisher/v3/applications/{packageName}/edits/{editId}/testers/{track}",
    operationId: "androidpublisher.edits.testers.get",
    summary: "Gets testers.",
  },
  {
    method: "PATCH",
    path: "/androidpublisher/v3/applications/{packageName}/edits/{editId}/testers/{track}",
    operationId: "androidpublisher.edits.testers.patch",
    summary: "Patches testers.",
  },
  {
    method: "PUT",
    path: "/androidpublisher/v3/applications/{packageName}/edits/{editId}/testers/{track}",
    operationId: "androidpublisher.edits.testers.update",
    summary: "Updates testers.",
  },
  {
    method: "GET",
    path: "/androidpublisher/v3/applications/{packageName}/edits/{editId}/tracks",
    operationId: "androidpublisher.edits.tracks.list",
    summary: "Lists all tracks.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/applications/{packageName}/edits/{editId}/tracks",
    operationId: "androidpublisher.edits.tracks.create",
    summary: "Creates a new track.",
  },
  {
    method: "GET",
    path: "/androidpublisher/v3/applications/{packageName}/edits/{editId}/tracks/{track}",
    operationId: "androidpublisher.edits.tracks.get",
    summary: "Gets a track.",
  },
  {
    method: "PATCH",
    path: "/androidpublisher/v3/applications/{packageName}/edits/{editId}/tracks/{track}",
    operationId: "androidpublisher.edits.tracks.patch",
    summary: "Patches a track.",
  },
  {
    method: "PUT",
    path: "/androidpublisher/v3/applications/{packageName}/edits/{editId}/tracks/{track}",
    operationId: "androidpublisher.edits.tracks.update",
    summary: "Updates a track.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/applications/{packageName}/edits/{editId}:commit",
    operationId: "androidpublisher.edits.commit",
    summary: "Commits an app edit.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/applications/{packageName}/edits/{editId}:validate",
    operationId: "androidpublisher.edits.validate",
    summary: "Validates an app edit.",
  },
  {
    method: "GET",
    path: "/androidpublisher/v3/applications/{packageName}/generatedApks/{versionCode}",
    operationId: "androidpublisher.generatedapks.list",
    summary: "Returns download metadata for all APKs generated from an app bundle.",
  },
  {
    method: "GET",
    path: "/androidpublisher/v3/applications/{packageName}/generatedApks/{versionCode}/downloads/{downloadId}:download",
    operationId: "androidpublisher.generatedapks.download",
    summary: "Downloads a single signed APK generated from an app bundle.",
  },
  {
    method: "GET",
    path: "/androidpublisher/v3/applications/{packageName}/inappproducts",
    operationId: "androidpublisher.inappproducts.list",
    summary: "Lists all in-app products.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/applications/{packageName}/inappproducts",
    operationId: "androidpublisher.inappproducts.insert",
    summary: "Creates an in-app product (a managed product or a subscription).",
  },
  {
    method: "DELETE",
    path: "/androidpublisher/v3/applications/{packageName}/inappproducts/{sku}",
    operationId: "androidpublisher.inappproducts.delete",
    summary: "Deletes an in-app product.",
  },
  {
    method: "GET",
    path: "/androidpublisher/v3/applications/{packageName}/inappproducts/{sku}",
    operationId: "androidpublisher.inappproducts.get",
    summary: "Gets an in-app product.",
  },
  {
    method: "PATCH",
    path: "/androidpublisher/v3/applications/{packageName}/inappproducts/{sku}",
    operationId: "androidpublisher.inappproducts.patch",
    summary: "Patches an in-app product.",
  },
  {
    method: "PUT",
    path: "/androidpublisher/v3/applications/{packageName}/inappproducts/{sku}",
    operationId: "androidpublisher.inappproducts.update",
    summary: "Updates an in-app product.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/applications/{packageName}/inappproducts:batchDelete",
    operationId: "androidpublisher.inappproducts.batchDelete",
    summary: "Deletes in-app products in batch.",
  },
  {
    method: "GET",
    path: "/androidpublisher/v3/applications/{packageName}/inappproducts:batchGet",
    operationId: "androidpublisher.inappproducts.batchGet",
    summary: "Reads multiple in-app products.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/applications/{packageName}/inappproducts:batchUpdate",
    operationId: "androidpublisher.inappproducts.batchUpdate",
    summary: "Updates or inserts one or more in-app products.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/applications/{packageName}/orders/{orderId}:refund",
    operationId: "androidpublisher.orders.refund",
    summary: "Refunds a user's subscription or in-app purchase order.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/applications/{packageName}/pricing:convertRegionPrices",
    operationId: "androidpublisher.monetization.convertRegionPrices",
    summary: "Calculates the region prices for a set of regions.",
  },
  {
    method: "GET",
    path: "/androidpublisher/v3/applications/{packageName}/purchases/products/{productId}/tokens/{token}",
    operationId: "androidpublisher.purchases.products.get",
    summary: "Checks the purchase and consumption status of an inapp item.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/applications/{packageName}/purchases/products/{productId}/tokens/{token}:acknowledge",
    operationId: "androidpublisher.purchases.products.acknowledge",
    summary: "Acknowledges a purchase of an inapp item.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/applications/{packageName}/purchases/products/{productId}/tokens/{token}:consume",
    operationId: "androidpublisher.purchases.products.consume",
    summary: "Consumes a purchase for an inapp item.",
  },
  {
    method: "GET",
    path: "/androidpublisher/v3/applications/{packageName}/purchases/subscriptions/{subscriptionId}/tokens/{token}",
    operationId: "androidpublisher.purchases.subscriptions.get",
    summary: "Checks whether a user's subscription purchase is valid.",
  },
  {
    method: "POST",
    path:
      "/androidpublisher/v3/applications/{packageName}/purchases/subscriptions/{subscriptionId}/tokens/{token}:acknowledge",
    operationId: "androidpublisher.purchases.subscriptions.acknowledge",
    summary: "Acknowledges a subscription purchase.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/applications/{packageName}/purchases/subscriptions/{subscriptionId}/tokens/{token}:cancel",
    operationId: "androidpublisher.purchases.subscriptions.cancel",
    summary: "Cancels a user's subscription purchase.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/applications/{packageName}/purchases/subscriptions/{subscriptionId}/tokens/{token}:defer",
    operationId: "androidpublisher.purchases.subscriptions.defer",
    summary: "Defers a user's subscription purchase until a future expiration time.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/applications/{packageName}/purchases/subscriptions/{subscriptionId}/tokens/{token}:refund",
    operationId: "androidpublisher.purchases.subscriptions.refund",
    summary: "Refunds a user's subscription purchase.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/applications/{packageName}/purchases/subscriptions/{subscriptionId}/tokens/{token}:revoke",
    operationId: "androidpublisher.purchases.subscriptions.revoke",
    summary: "Refunds and immediately revokes a user's subscription purchase.",
  },
  {
    method: "GET",
    path: "/androidpublisher/v3/applications/{packageName}/purchases/subscriptionsv2/tokens/{token}",
    operationId: "androidpublisher.purchases.subscriptionsv2.get",
    summary: "Get metadata about a subscription.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/applications/{packageName}/purchases/subscriptionsv2/tokens/{token}:revoke",
    operationId: "androidpublisher.purchases.subscriptionsv2.revoke",
    summary: "Revoke a subscription purchase for the user.",
  },
  {
    method: "GET",
    path: "/androidpublisher/v3/applications/{packageName}/purchases/voidedpurchases",
    operationId: "androidpublisher.purchases.voidedpurchases.list",
    summary: "Lists the purchases that were canceled, refunded or charged-back.",
  },
  {
    method: "GET",
    path: "/androidpublisher/v3/applications/{packageName}/reviews",
    operationId: "androidpublisher.reviews.list",
    summary: "Lists all reviews.",
  },
  {
    method: "GET",
    path: "/androidpublisher/v3/applications/{packageName}/reviews/{reviewId}",
    operationId: "androidpublisher.reviews.get",
    summary: "Gets a single review.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/applications/{packageName}/reviews/{reviewId}:reply",
    operationId: "androidpublisher.reviews.reply",
    summary: "Replies to a single review, or updates an existing reply.",
  },
  {
    method: "GET",
    path: "/androidpublisher/v3/applications/{packageName}/subscriptions",
    operationId: "androidpublisher.monetization.subscriptions.list",
    summary: "Lists all subscriptions under a given app.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/applications/{packageName}/subscriptions",
    operationId: "androidpublisher.monetization.subscriptions.create",
    summary: "Creates a new subscription.",
  },
  {
    method: "DELETE",
    path: "/androidpublisher/v3/applications/{packageName}/subscriptions/{productId}",
    operationId: "androidpublisher.monetization.subscriptions.delete",
    summary: "Deletes a subscription.",
  },
  {
    method: "GET",
    path: "/androidpublisher/v3/applications/{packageName}/subscriptions/{productId}",
    operationId: "androidpublisher.monetization.subscriptions.get",
    summary: "Reads a single subscription.",
  },
  {
    method: "PATCH",
    path: "/androidpublisher/v3/applications/{packageName}/subscriptions/{productId}",
    operationId: "androidpublisher.monetization.subscriptions.patch",
    summary: "Updates an existing subscription.",
  },
  {
    method: "DELETE",
    path: "/androidpublisher/v3/applications/{packageName}/subscriptions/{productId}/basePlans/{basePlanId}",
    operationId: "androidpublisher.monetization.subscriptions.basePlans.delete",
    summary: "Deletes a base plan.",
  },
  {
    method: "GET",
    path: "/androidpublisher/v3/applications/{packageName}/subscriptions/{productId}/basePlans/{basePlanId}/offers",
    operationId: "androidpublisher.monetization.subscriptions.basePlans.offers.list",
    summary: "Lists all offers under a given subscription.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/applications/{packageName}/subscriptions/{productId}/basePlans/{basePlanId}/offers",
    operationId: "androidpublisher.monetization.subscriptions.basePlans.offers.create",
    summary: "Creates a new subscription offer.",
  },
  {
    method: "DELETE",
    path:
      "/androidpublisher/v3/applications/{packageName}/subscriptions/{productId}/basePlans/{basePlanId}/offers/{offerId}",
    operationId: "androidpublisher.monetization.subscriptions.basePlans.offers.delete",
    summary: "Deletes a subscription offer.",
  },
  {
    method: "GET",
    path:
      "/androidpublisher/v3/applications/{packageName}/subscriptions/{productId}/basePlans/{basePlanId}/offers/{offerId}",
    operationId: "androidpublisher.monetization.subscriptions.basePlans.offers.get",
    summary: "Reads a single offer.",
  },
  {
    method: "PATCH",
    path:
      "/androidpublisher/v3/applications/{packageName}/subscriptions/{productId}/basePlans/{basePlanId}/offers/{offerId}",
    operationId: "androidpublisher.monetization.subscriptions.basePlans.offers.patch",
    summary: "Updates an existing subscription offer.",
  },
  {
    method: "POST",
    path:
      "/androidpublisher/v3/applications/{packageName}/subscriptions/{productId}/basePlans/{basePlanId}/offers/{offerId}:activate",
    operationId: "androidpublisher.monetization.subscriptions.basePlans.offers.activate",
    summary: "Activates a subscription offer.",
  },
  {
    method: "POST",
    path:
      "/androidpublisher/v3/applications/{packageName}/subscriptions/{productId}/basePlans/{basePlanId}/offers/{offerId}:deactivate",
    operationId: "androidpublisher.monetization.subscriptions.basePlans.offers.deactivate",
    summary: "Deactivates a subscription offer.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/applications/{packageName}/subscriptions/{productId}/basePlans/{basePlanId}/offers:batchGet",
    operationId: "androidpublisher.monetization.subscriptions.basePlans.offers.batchGet",
    summary: "Reads one or more subscription offers.",
  },
  {
    method: "POST",
    path:
      "/androidpublisher/v3/applications/{packageName}/subscriptions/{productId}/basePlans/{basePlanId}/offers:batchUpdate",
    operationId: "androidpublisher.monetization.subscriptions.basePlans.offers.batchUpdate",
    summary: "Updates a batch of subscription offers.",
  },
  {
    method: "POST",
    path:
      "/androidpublisher/v3/applications/{packageName}/subscriptions/{productId}/basePlans/{basePlanId}/offers:batchUpdateStates",
    operationId: "androidpublisher.monetization.subscriptions.basePlans.offers.batchUpdateStates",
    summary: "Updates a batch of subscription offer states.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/applications/{packageName}/subscriptions/{productId}/basePlans/{basePlanId}:activate",
    operationId: "androidpublisher.monetization.subscriptions.basePlans.activate",
    summary: "Activates a base plan.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/applications/{packageName}/subscriptions/{productId}/basePlans/{basePlanId}:deactivate",
    operationId: "androidpublisher.monetization.subscriptions.basePlans.deactivate",
    summary: "Deactivates a base plan.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/applications/{packageName}/subscriptions/{productId}/basePlans/{basePlanId}:migratePrices",
    operationId: "androidpublisher.monetization.subscriptions.basePlans.migratePrices",
    summary: "Migrates subscribers receiving an historical price to the current price.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/applications/{packageName}/subscriptions/{productId}/basePlans:batchMigratePrices",
    operationId: "androidpublisher.monetization.subscriptions.basePlans.batchMigratePrices",
    summary: "Batch variant of the MigrateBasePlanPrices endpoint.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/applications/{packageName}/subscriptions/{productId}/basePlans:batchUpdateStates",
    operationId: "androidpublisher.monetization.subscriptions.basePlans.batchUpdateStates",
    summary: "Activates or deactivates base plans across one or multiple subscriptions.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/applications/{packageName}/subscriptions/{productId}:archive",
    operationId: "androidpublisher.monetization.subscriptions.archive",
    summary: "Deprecated: subscription archiving is not supported.",
  },
  {
    method: "GET",
    path: "/androidpublisher/v3/applications/{packageName}/subscriptions:batchGet",
    operationId: "androidpublisher.monetization.subscriptions.batchGet",
    summary: "Reads one or more subscriptions.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/applications/{packageName}/subscriptions:batchUpdate",
    operationId: "androidpublisher.monetization.subscriptions.batchUpdate",
    summary: "Updates a batch of subscriptions.",
  },
  {
    method: "GET",
    path: "/androidpublisher/v3/applications/{packageName}/systemApks/{versionCode}/variants",
    operationId: "androidpublisher.systemapks.variants.list",
    summary: "Returns the list of previously created system APK variants.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/applications/{packageName}/systemApks/{versionCode}/variants",
    operationId: "androidpublisher.systemapks.variants.create",
    summary: "Creates an APK suitable for inclusion in a system image.",
  },
  {
    method: "GET",
    path: "/androidpublisher/v3/applications/{packageName}/systemApks/{versionCode}/variants/{variantId}",
    operationId: "androidpublisher.systemapks.variants.get",
    summary: "Returns a previously created system APK variant.",
  },
  {
    method: "GET",
    path: "/androidpublisher/v3/applications/{packageName}/systemApks/{versionCode}/variants/{variantId}:download",
    operationId: "androidpublisher.systemapks.variants.download",
    summary: "Downloads a previously created system APK.",
  },
  {
    method: "DELETE",
    path: "/androidpublisher/v3/{name}",
    operationId: "androidpublisher.users.delete",
    summary: "Removes all access for the user to the given developer account.",
  },
  {
    method: "GET",
    path: "/androidpublisher/v3/{name}",
    operationId: "androidpublisher.externaltransactions.getexternaltransaction",
    summary: "Gets an existing external transaction.",
  },
  {
    method: "PATCH",
    path: "/androidpublisher/v3/{name}",
    operationId: "androidpublisher.users.patch",
    summary: "Updates access for the user to the developer account.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/{name}:refund",
    operationId: "androidpublisher.externaltransactions.refundexternaltransaction",
    summary: "Refunds or partially refunds an existing external transaction.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/{parent}/externalTransactions",
    operationId: "androidpublisher.externaltransactions.createexternaltransaction",
    summary: "Creates a new external transaction.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/{parent}/grants",
    operationId: "androidpublisher.grants.create",
    summary: "Grant access for a user to the given package.",
  },
  {
    method: "GET",
    path: "/androidpublisher/v3/{parent}/users",
    operationId: "androidpublisher.users.list",
    summary: "Lists all users with access to a developer account.",
  },
  {
    method: "POST",
    path: "/androidpublisher/v3/{parent}/users",
    operationId: "androidpublisher.users.create",
    summary: "Grant access for a user to the given developer account.",
  },
];
