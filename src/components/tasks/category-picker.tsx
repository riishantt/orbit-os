"use client";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { CategoryTreeItem } from "@/app/(app)/tasks/actions";

interface CategoryPickerProps {
  categories: CategoryTreeItem[];
  selectedCategoryId: string | null;
  selectedSubcategoryId: string | null;
  selectedSubSubcategoryId: string | null;
  onSelectCategory: (id: string | null) => void;
  onSelectSubcategory: (id: string | null) => void;
  onSelectSubSubcategory: (id: string | null) => void;
}

export function CategoryPicker({
  categories,
  selectedCategoryId,
  selectedSubcategoryId,
  selectedSubSubcategoryId,
  onSelectCategory,
  onSelectSubcategory,
  onSelectSubSubcategory,
}: CategoryPickerProps) {
  const selectedCategory = categories.find((c) => c.id === selectedCategoryId);
  const subcategories = selectedCategory?.subcategories || [];
  const selectedSubcategory = subcategories.find((s) => s.id === selectedSubcategoryId);
  const subSubcategories = selectedSubcategory?.sub_subcategories || [];

  return (
    <div className="flex flex-col gap-2 w-full">
      {/* Mobile cascading Select dropdowns */}
      <div className="flex md:hidden flex-col gap-2.5 w-full">
        <Select
          value={selectedCategoryId || undefined}
          onValueChange={(val) => {
            if (!val) return;
            onSelectCategory(val);
          }}
        >
          <SelectTrigger aria-label="Category" className="w-full min-h-11 text-base sm:text-sm">
            <SelectValue placeholder="Select Category">
              {selectedCategory?.name || "Select Category"}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {categories.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                <span className="flex items-center gap-2">
                  {c.color && (
                    <span
                      className="size-2 rounded-none shrink-0"
                      style={{ backgroundColor: c.color }}
                    />
                  )}
                  {c.name}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {selectedCategory && subcategories.length > 0 && (
          <Select
            value={selectedSubcategoryId || "all"}
            onValueChange={(val) => {
              if (!val) return;
              if (val === "all") onSelectSubcategory(null);
              else onSelectSubcategory(val);
            }}
          >
            <SelectTrigger aria-label="Subcategory" className="w-full min-h-11 text-base sm:text-sm">
              <SelectValue placeholder="All Subcategories">
                {selectedSubcategoryId
                  ? subcategories.find((s) => s.id === selectedSubcategoryId)?.name || "All Subcategories"
                  : "All Subcategories"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Subcategories</SelectItem>
              {subcategories.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {selectedSubcategory && subSubcategories.length > 0 && (
          <Select
            value={selectedSubSubcategoryId || "all"}
            onValueChange={(val) => {
              if (!val) return;
              if (val === "all") onSelectSubSubcategory(null);
              else onSelectSubSubcategory(val);
            }}
          >
            <SelectTrigger aria-label="Sub-subcategory" className="w-full min-h-11 text-base sm:text-sm">
              <SelectValue placeholder="All Sub-subcategories">
                {selectedSubSubcategoryId
                  ? subSubcategories.find((ss) => ss.id === selectedSubSubcategoryId)?.name || "All Sub-subcategories"
                  : "All Sub-subcategories"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Sub-subcategories</SelectItem>
              {subSubcategories.map((ss) => (
                <SelectItem key={ss.id} value={ss.id}>
                  {ss.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      {/* Desktop drill-down button rows */}
      <div className="hidden md:flex flex-col gap-2">
        {/* Row 1: Top-level categories */}
        <div className="flex flex-wrap items-center gap-1.5">
          {categories.map((cat) => {
            const isSelected = cat.id === selectedCategoryId;
            return (
              <Button
                key={cat.id}
                variant={isSelected ? "default" : "outline"}
                size="sm"
                onClick={() => onSelectCategory(cat.id)}
                className="gap-1.5"
              >
                {cat.color && (
                  <span
                    className="size-2 rounded-none shrink-0"
                    style={{ backgroundColor: cat.color }}
                  />
                )}
                {cat.name}
              </Button>
            );
          })}
        </div>

        {/* Row 2: Subcategories */}
        {selectedCategory && subcategories.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pl-4 border-l-2 border-border/60">
            <Button
              variant={selectedSubcategoryId === null ? "secondary" : "ghost"}
              size="sm"
              onClick={() => onSelectSubcategory(null)}
            >
              All in {selectedCategory.name}
            </Button>
            {subcategories.map((sub) => {
              const isSelected = sub.id === selectedSubcategoryId;
              return (
                <Button
                  key={sub.id}
                  variant={isSelected ? "secondary" : "ghost"}
                  size="sm"
                  onClick={() => onSelectSubcategory(isSelected ? null : sub.id)}
                  className={cn(isSelected && "bg-secondary font-medium")}
                >
                  {sub.name}
                </Button>
              );
            })}
          </div>
        )}

        {/* Row 3: Sub-subcategories */}
        {selectedSubcategory && subSubcategories.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pl-8 border-l-2 border-border/60">
            <Button
              variant={selectedSubSubcategoryId === null ? "secondary" : "ghost"}
              size="sm"
              onClick={() => onSelectSubSubcategory(null)}
            >
              All in {selectedSubcategory.name}
            </Button>
            {subSubcategories.map((subsub) => {
              const isSelected = subsub.id === selectedSubSubcategoryId;
              return (
                <Button
                  key={subsub.id}
                  variant={isSelected ? "secondary" : "ghost"}
                  size="sm"
                  onClick={() => onSelectSubSubcategory(isSelected ? null : subsub.id)}
                  className={cn(isSelected && "bg-secondary font-medium")}
                >
                  {subsub.name}
                </Button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
