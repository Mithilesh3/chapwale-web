import { type MenuCategory, type MenuItem } from "../menu";

export type AdminMenuSort = "Display Order" | "Newest" | "Oldest" | "Price Low High" | "Price High Low" | "Alphabetical";

export function sortAdminMenuItems(items: MenuItem[], sort: AdminMenuSort): MenuItem[] {
  const sorted = [...items];

  if (sort === "Display Order") {
    sorted.sort((a, b) => a.displayOrder - b.displayOrder);
    return sorted;
  }

  if (sort === "Alphabetical") {
    sorted.sort((a, b) => a.name.localeCompare(b.name, "en-IN"));
    return sorted;
  }

  if (sort === "Price Low High") {
    sorted.sort((a, b) => a.price - b.price);
    return sorted;
  }

  if (sort === "Price High Low") {
    sorted.sort((a, b) => b.price - a.price);
    return sorted;
  }

  sorted.sort((a, b) => {
    const left = a.createdAt?.getTime() ?? 0;
    const right = b.createdAt?.getTime() ?? 0;
    return right - left;
  });

  if (sort === "Oldest") {
    sorted.reverse();
  }

  return sorted;
}

export function getSelectableMenuCategories(categories: MenuCategory[]): MenuCategory[] {
  return categories.filter((category) => !category.isHidden && !category.isDeleted);
}
