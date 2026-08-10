export const providerAlias = (provide: string) =>
  provide.replace(/^so:/, "").replace(/=.*/, "").replace(/\(.*$/, "").trim()
