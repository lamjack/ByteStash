import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CategorySuggestions from "./CategorySuggestions";

const translations: Record<string, string> = {
  "categorySuggestions.placeholder": "Add category",
  "categorySuggestions.title": "Categories",
  "categorySuggestions.addNewLabel": "新增",
  "baseDropdown.addNewLabel": "新增",
};

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => translations[key] ?? key }),
}));

describe("CategorySuggestions", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it("preserves prefixed category names when adding via click or comma in Chinese UI", async () => {
    const onCategorySelect = vi.fn();

    await act(async () => {
      root.render(
        <CategorySuggestions
          inputValue="type:howto"
          onInputChange={() => {}}
          onCategorySelect={onCategorySelect}
          existingCategories={[]}
          selectedCategories={[]}
          handleHashtag={false}
        />
      );
    });

    const input = container.querySelector("input");
    expect(input).not.toBeNull();

    await act(async () => {
      input!.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    });

    const option = container.querySelector('[role="option"]');
    expect(option).not.toBeNull();
    await act(async () => {
      option!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(onCategorySelect).toHaveBeenCalledWith("type:howto");

    onCategorySelect.mockClear();
    await act(async () => {
      root.render(
        <CategorySuggestions
          inputValue="folder:clients/體育局-id"
          onInputChange={() => {}}
          onCategorySelect={onCategorySelect}
          existingCategories={[]}
          selectedCategories={[]}
          handleHashtag={false}
        />
      );
    });

    await act(async () => {
      input!.dispatchEvent(new KeyboardEvent("keydown", { key: ",", bubbles: true }));
    });

    expect(onCategorySelect).toHaveBeenCalledWith("folder:clients/體育局-id");
  });
});
