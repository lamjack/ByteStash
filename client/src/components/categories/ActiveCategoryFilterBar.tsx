import React from "react";
import { Folder } from "lucide-react";
import { describeCategory } from "../../utils/categories/categoryUtils";

interface ActiveCategoryFilterBarProps {
  label: string;
  categories: string[];
  onCategoryClick: (category: string) => void;
}

const ActiveCategoryFilterBar: React.FC<ActiveCategoryFilterBarProps> = ({
  label,
  categories,
  onCategoryClick,
}) => {
  if (categories.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2 mb-4">
      <span className="text-sm text-light-text-secondary dark:text-dark-text-secondary">
        {label}:
      </span>
      {categories.map((category) => {
        const { label: displayLabel, isFolder } = describeCategory(category);
        return (
          <button
            key={category}
            type="button"
            title={isFolder ? category : undefined}
            onClick={() => onCategoryClick(category)}
            className="flex items-center gap-1 px-2 py-1 text-sm rounded-md bg-light-primary/20 dark:bg-dark-primary/20 text-light-primary dark:text-dark-primary hover:bg-light-primary/30 dark:hover:bg-dark-primary/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary"
          >
            {isFolder && <Folder size={14} className="shrink-0" aria-hidden="true" />}
            <span>{displayLabel}</span>
            <span className="text-light-text-secondary dark:text-dark-text-secondary hover:text-light-text dark:hover:text-dark-text">
              ×
            </span>
          </button>
        );
      })}
    </div>
  );
};

export default ActiveCategoryFilterBar;
