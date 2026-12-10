export const SUB_ID = "subid";
export const RESOURCE_GROUP = "rg1";
export const SERVICE_NAME = "apimService1";

export const PRODUCTS_BY_TAGS_PATH =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/productsByTags";

export const TAG_PAGE = {
  value: [
    {
      product: {
        approvalRequired: false,
        description: "Subscribers will be able to run 5 calls/minute up to a maximum of 100 calls/week.",
        id: "/products/starter",
        name: "Starter",
        state: "published" as const,
        subscriptionRequired: true,
        subscriptionsLimit: 1,
        terms: "",
      },
      tag: { id: "/tags/apitag123", name: "awesomeTag" },
    },
  ],
};

export const NEXT_PAGE = {
  nextLink: "https://management.azure.com/next-page",
  value: [],
};
