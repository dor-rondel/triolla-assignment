/** One fridge and the loggers currently sitting in it. */
export type CatalogFridge = {
  name: string;
  loggerIds: readonly string[];
};

/** One city bakery from `GET /api/catalog`. */
export type CatalogBranch = {
  name: string;
  fridges: readonly CatalogFridge[];
};

/** Catalog response body. */
export type CatalogResponse = {
  branches: readonly CatalogBranch[];
};

/**
 * `GET /api/catalog/branches/:branchName`.
 * Logger ids are bakery-scoped so a unit that changed fridges still appears.
 */
export type CatalogBranchOptions = {
  name: string;
  fridgeNames: readonly string[];
  loggerIds: readonly string[];
};
