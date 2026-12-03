import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ActiveCategoryFilterBar from "./ActiveCategoryFilterBar";

describe("ActiveCategoryFilterBar", () => {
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

  it("hides the folder: prefix on active filter chips and passes the raw value on click", async () => {
    const onCategoryClick = vi.fn();

    await act(async () => {
      root.render(
        <ActiveCategoryFilterBar
          label="Filtered by categories"
          categories={["folder:clients/體育局-id", "type:howto"]}
          onCategoryClick={onCategoryClick}
        />
      );
    });

    const buttons = Array.from(container.querySelectorAll("button"));
    expect(buttons).toHaveLength(2);
    expect(buttons[0].textContent).toContain("clients/體育局-id");
    expect(buttons[0].textContent).not.toContain("folder:");
    expect(buttons[0].getAttribute("title")).toBe("folder:clients/體育局-id");
    expect(buttons[1].textContent).toContain("type:howto");
    expect(buttons[1].getAttribute("title")).toBeNull();

    await act(async () => {
      buttons[0].dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(onCategoryClick).toHaveBeenCalledWith("folder:clients/體育局-id");
  });
});
