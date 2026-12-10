/** Path prefix shared by every Account Filter operation. */
export const ACCOUNT_FILTERS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/accountFilters";

/** Path of one named Account Filter. */
export const ACCOUNT_FILTER_TEMPLATE = `${ACCOUNT_FILTERS_TEMPLATE}/{filterName}`;
