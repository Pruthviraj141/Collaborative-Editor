import { useEffect, useRef } from "react";

export function useDropdown(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent | FocusEvent) => {
      if (event.target instanceof Node && !ref.current?.contains(event.target)) close();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [open, close]);

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (!open || !ref.current) return;
    if (event.key === "Escape") {
      event.stopPropagation();
      event.preventDefault();
      ref.current.querySelector<HTMLButtonElement>("button[aria-expanded]")?.focus();
      close();
      return;
    }
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    const items = [...ref.current.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')];
    if (!items.length) return;
    event.preventDefault();
    event.stopPropagation();
    const current = items.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === "Home" || (current === -1 && event.key === "ArrowDown")) items[0]?.focus();
    else if (event.key === "End" || current === -1) items.at(-1)?.focus();
    else items[(current + items.length + (event.key === "ArrowDown" ? 1 : -1)) % items.length]?.focus();
  }

  return { ref, onKeyDown };
}
