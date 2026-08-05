"use client";

import { type MenuCategory } from "../../../lib/menu";

export type MenuAvailabilityFilter = "All" | "Available" | "Unavailable";
export type MenuTypeFilter = "All" | "Veg" | "Non-Veg";
export type MenuFeaturedFilter = "All" | "Featured";
export type MenuSort = "Display Order" | "Newest" | "Oldest" | "Price Low High" | "Price High Low" | "Alphabetical";

type MenuFiltersProps = {
  availability: MenuAvailabilityFilter;
  typeFilter: MenuTypeFilter;
  featured: MenuFeaturedFilter;
  category: string;
  sort: MenuSort;
  categories: MenuCategory[];
  onAvailabilityChange: (value: MenuAvailabilityFilter) => void;
  onTypeFilterChange: (value: MenuTypeFilter) => void;
  onFeaturedChange: (value: MenuFeaturedFilter) => void;
  onCategoryChange: (value: string) => void;
  onSortChange: (value: MenuSort) => void;
};

export default function MenuFilters({
  availability,
  typeFilter,
  featured,
  category,
  sort,
  categories,
  onAvailabilityChange,
  onTypeFilterChange,
  onFeaturedChange,
  onCategoryChange,
  onSortChange,
}: MenuFiltersProps) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
      <label className="space-y-1">
        <span className="text-xs uppercase tracking-[0.12em] text-white/55">Availability</span>
        <select
          value={availability}
          onChange={(event) => onAvailabilityChange(event.target.value as MenuAvailabilityFilter)}
          className="h-10 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]"
        >
          <option value="All">All</option>
          <option value="Available">Available</option>
          <option value="Unavailable">Unavailable</option>
        </select>
      </label>

      <label className="space-y-1">
        <span className="text-xs uppercase tracking-[0.12em] text-white/55">Type</span>
        <select
          value={typeFilter}
          onChange={(event) => onTypeFilterChange(event.target.value as MenuTypeFilter)}
          className="h-10 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]"
        >
          <option value="All">All</option>
          <option value="Veg">Veg</option>
          <option value="Non-Veg">Non-Veg</option>
        </select>
      </label>

      <label className="space-y-1">
        <span className="text-xs uppercase tracking-[0.12em] text-white/55">Featured</span>
        <select
          value={featured}
          onChange={(event) => onFeaturedChange(event.target.value as MenuFeaturedFilter)}
          className="h-10 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]"
        >
          <option value="All">All</option>
          <option value="Featured">Featured</option>
        </select>
      </label>

      <label className="space-y-1">
        <span className="text-xs uppercase tracking-[0.12em] text-white/55">Category</span>
        <select
          value={category}
          onChange={(event) => onCategoryChange(event.target.value)}
          className="h-10 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]"
        >
          <option value="">All</option>
          {categories.map((categoryItem) => (
            <option key={categoryItem.id} value={categoryItem.name}>
              {categoryItem.name}
            </option>
          ))}
        </select>
      </label>

      <label className="space-y-1">
        <span className="text-xs uppercase tracking-[0.12em] text-white/55">Sort</span>
        <select
          value={sort}
          onChange={(event) => onSortChange(event.target.value as MenuSort)}
          className="h-10 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]"
        >
          <option value="Display Order">Display Order</option>
          <option value="Newest">Newest</option>
          <option value="Oldest">Oldest</option>
          <option value="Price Low High">Price Low → High</option>
          <option value="Price High Low">Price High → Low</option>
          <option value="Alphabetical">Alphabetical</option>
        </select>
      </label>
    </div>
  );
}
