import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SearchBar } from "./SearchBar";

const translations: Record<string, string> = {
  "categories.title": "Categories",
  "categories.addNew": "Add new",
  "baseDropdown.addNewLabel": "Add new",
};

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => translations[key] ?? key }),
}));

const getStackingLevel = (element: Element) => {
  const stackingClass = Array.from(element.classList).find((className) =>
    /^z-\d+$/.test(className)
  );

  return Number(stackingClass?.slice(2) ?? 0);
};

describe("SearchBar", () => {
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

  it("keeps hashtag suggestions above snippet card controls", async () => {
    await act(async () => {
      root.render(
        <>
          <SearchBar
            value="#git"
            onChange={() => {}}
            onCategorySelect={() => {}}
            existingCategories={["gitignore"]}
            selectedCategories={[]}
          />
          <div data-testid="snippet-controls" className="relative z-20" />
        </>
      );
    });

    const input = container.querySelector("input");
    expect(input).not.toBeNull();

    await act(async () => {
      input!.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    });

    const suggestions = container.querySelector('[role="listbox"]');
    const snippetControls = container.querySelector(
      '[data-testid="snippet-controls"]'
    );
    expect(suggestions).not.toBeNull();
    expect(snippetControls).not.toBeNull();
    expect(getStackingLevel(suggestions!)).toBeGreaterThan(
      getStackingLevel(snippetControls!)
    );
  });

  it("hides the folder: prefix in hashtag suggestions while passing the raw value on select", async () => {
    const onCategorySelect = vi.fn();

    await act(async () => {
      root.render(
        <SearchBar
          value="#clients"
          onChange={() => {}}
          onCategorySelect={onCategorySelect}
          existingCategories={["folder:clients/體育局-id"]}
          selectedCategories={[]}
        />
      );
    });

    const input = container.querySelector("input");
    await act(async () => {
      input!.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    });

    const option = container.querySelector('[role="option"]');
    expect(option).not.toBeNull();
    expect(option?.textContent).toBe("clients/體育局-id");
    expect(option?.textContent).not.toContain("folder:");

    await act(async () => {
      option!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(onCategorySelect).toHaveBeenCalledWith("folder:clients/體育局-id");
  });

  it("preserves prefixed category names when adding a new hashtag category in Chinese UI", async () => {
    translations["categories.addNew"] = "新增";
    translations["baseDropdown.addNewLabel"] = "新增";
    const onCategorySelect = vi.fn();

    try {
      await act(async () => {
        root.render(
          <SearchBar
            value="#type:howto"
            onChange={() => {}}
            onCategorySelect={onCategorySelect}
            existingCategories={[]}
            selectedCategories={[]}
          />
        );
      });

      const input = container.querySelector("input");
      await act(async () => {
        input!.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
      });

      const option = container.querySelector('[role="option"]');
      expect(option).not.toBeNull();
      await act(async () => {
        option!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });

      expect(onCategorySelect).toHaveBeenCalledWith("type:howto");
    } finally {
      translations["categories.addNew"] = "Add new";
      translations["baseDropdown.addNewLabel"] = "Add new";
    }
  });
});
