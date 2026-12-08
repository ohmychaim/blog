/// <reference types="vite/client" />
declare module "virtual:collection" {
  const data: import("./lib/model").CollectionData;
  export default data;
}
declare module "virtual:skills" {
  const data: import("./lib/skills").SkillCatalog;
  export default data;
}
declare module "virtual:trends" {
  const data: import("./lib/trends").TrendCatalog;
  export default data;
}
