import { LABS_GROUP, LABS_SUBSCRIPTION, type EndpointRow } from "./base";

/** Labs, artifact sources, artifacts, cost insights, costs, custom images, formulas, gallery images. */
export const PART_ONE: readonly EndpointRow[] = [
  ["GET", LABS_SUBSCRIPTION, "Lab_ListBySubscription"],
  ["GET", LABS_GROUP, "Lab_ListByResourceGroup"],
  ["GET", `${LABS_GROUP}/{labName}/artifactsources`, "ArtifactSource_List"],
  ["GET", `${LABS_GROUP}/{labName}/artifactsources/{artifactSourceName}/artifacts`, "Artifact_List"],
  ["GET", `${LABS_GROUP}/{labName}/artifactsources/{artifactSourceName}/artifacts/{name}`, "Artifact_GetResource"],
  [
    "POST",
    `${LABS_GROUP}/{labName}/artifactsources/{artifactSourceName}/artifacts/{name}/generateArmTemplate`,
    "Artifact_GenerateArmTemplate",
  ],
  ["DELETE", `${LABS_GROUP}/{labName}/artifactsources/{name}`, "ArtifactSource_DeleteResource"],
  ["GET", `${LABS_GROUP}/{labName}/artifactsources/{name}`, "ArtifactSource_GetResource"],
  ["PATCH", `${LABS_GROUP}/{labName}/artifactsources/{name}`, "ArtifactSource_PatchResource"],
  ["PUT", `${LABS_GROUP}/{labName}/artifactsources/{name}`, "ArtifactSource_CreateOrUpdateResource"],
  ["GET", `${LABS_GROUP}/{labName}/costinsights`, "CostInsight_List"],
  ["GET", `${LABS_GROUP}/{labName}/costinsights/{name}`, "CostInsight_GetResource"],
  ["POST", `${LABS_GROUP}/{labName}/costinsights/{name}/refreshData`, "CostInsight_RefreshData"],
  ["GET", `${LABS_GROUP}/{labName}/costs`, "Cost_List"],
  ["GET", `${LABS_GROUP}/{labName}/costs/{name}`, "Cost_GetResource"],
  ["POST", `${LABS_GROUP}/{labName}/costs/{name}/refreshData`, "Cost_RefreshData"],
  ["GET", `${LABS_GROUP}/{labName}/customimages`, "CustomImage_List"],
  ["DELETE", `${LABS_GROUP}/{labName}/customimages/{name}`, "CustomImage_DeleteResource"],
  ["GET", `${LABS_GROUP}/{labName}/customimages/{name}`, "CustomImage_GetResource"],
  ["PUT", `${LABS_GROUP}/{labName}/customimages/{name}`, "CustomImage_CreateOrUpdateResource"],
  ["GET", `${LABS_GROUP}/{labName}/formulas`, "Formula_List"],
  ["DELETE", `${LABS_GROUP}/{labName}/formulas/{name}`, "Formula_DeleteResource"],
  ["GET", `${LABS_GROUP}/{labName}/formulas/{name}`, "Formula_GetResource"],
  ["PUT", `${LABS_GROUP}/{labName}/formulas/{name}`, "Formula_CreateOrUpdateResource"],
  ["GET", `${LABS_GROUP}/{labName}/galleryimages`, "GalleryImage_List"],
];
