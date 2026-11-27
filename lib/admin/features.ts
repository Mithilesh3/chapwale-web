// Admin panel sections that can be switched on or off without deleting their code.
//
// kitchen: the Kitchen board (/admin/kitchen) is hidden for now. Its components, data access
// (lib/admin/kitchen.ts) and the shared order status logic are kept unchanged; order status
// updates continue to work from the Orders section. Set to `true` to bring Kitchen back in the
// sidebar and re-open the page.
export const ADMIN_FEATURES = {
  kitchen: false,
} as const;

export type AdminFeature = keyof typeof ADMIN_FEATURES;
