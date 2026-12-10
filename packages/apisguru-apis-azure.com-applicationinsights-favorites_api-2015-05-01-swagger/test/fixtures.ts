export const SUB_ID = "subid";
export const RESOURCE_GROUP = "my-resource-group";
export const RESOURCE_NAME = "my-ai-component";
export const FAVORITE_ID = "deadb33f-5e0d-4064-8ebb-1a4ed0313eb2";

export const FAVORITE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/favorites";
export const FAVORITE_ID_TEMPLATE = `${FAVORITE_TEMPLATE}/{favoriteId}`;

export const FAVORITE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Insights/components/${RESOURCE_NAME}/favorites`;
export const FAVORITE_ID_PATH = `${FAVORITE_PATH}/${FAVORITE_ID}`;

export const FAVORITE = {
  Category: "",
  Config: '{"QueryText":"*"}',
  FavoriteId: FAVORITE_ID,
  FavoriteType: "shared",
  IsGeneratedFromTemplate: false,
  Name: "Example Search Blade Favorite",
  SourceType: "",
  Tags: ["SampleTag1", "SampleTag2"],
  TimeModified: "2018-01-31T23:59:25.4594264Z",
  Version: "Search",
};

export const FAVORITE_LIST = [FAVORITE, { ...FAVORITE, FavoriteId: "second-id", Tags: ["SampleTag2"] }];
