"use client";

import * as React from "react";
import { Check, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface DropdownMenuContextValue {
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

const DropdownMenuContext =
  React.createContext<DropdownMenuContextValue | null>(null);

function useDropdownMenu() {
  const ctx = React.useContext(DropdownMenuContext);
  if (!ctx) {
    throw new Error("DropdownMenu components must be used within DropdownMenu");
  }
  return ctx;
}

export function DropdownMenu({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    function handleClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <DropdownMenuContext.Provider value={{ open, setOpen }}>
      <div ref={containerRef} className="relative inline-block w-full">
        {children}
      </div>
    </DropdownMenuContext.Provider>
  );
}

export function DropdownMenuTrigger({
  render,
  children,
  className,
}: {
  render?: React.ReactElement<{ onClick?: (e: React.MouseEvent) => void; className?: string }>;
  children?: React.ReactNode;
  className?: string;
}) {
  const { open, setOpen } = useDropdownMenu();

  if (render) {
    return React.cloneElement(render, {
      onClick: (e: React.MouseEvent) => {
        render.props.onClick?.(e);
        setOpen((prev) => !prev);
      },
      className: cn(
        "flex w-full items-center justify-between gap-2",
        render.props.className,
        className
      ),
      "aria-expanded": open,
    } as Record<string, unknown>);
  }

  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={() => setOpen((prev) => !prev)}
      className={cn(
        "flex h-11 w-full items-center justify-between rounded-md border border-ccis-ink/20 bg-white/90 px-3 text-sm text-ccis-ink",
        className
      )}
    >
      <span className="truncate">{children}</span>
      <ChevronDown className="h-4 w-4 shrink-0 opacity-60" />
    </button>
  );
}

export function DropdownMenuContent({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const { open } = useDropdownMenu();
  if (!open) return null;

  return (
    <div
      className={cn(
        "absolute left-0 top-full z-[120] mt-1.5 max-h-64 min-w-[12rem] w-full overflow-y-auto rounded-xl border border-ccis-ink/15 bg-white p-1.5 shadow-xl",
        className
      )}
    >
      {children}
    </div>
  );
}

export function DropdownMenuGroup({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className="space-y-0.5">{children}</div>;
}

export function DropdownMenuLabel({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "px-2.5 py-1.5 font-subtext text-[11px] font-semibold uppercase tracking-wider text-ccis-espresso/70",
        className
      )}
    >
      {children}
    </div>
  );
}

interface RadioGroupContextValue {
  value: string;
  onValueChange: (value: string) => void;
}

const RadioGroupContext = React.createContext<RadioGroupContextValue | null>(
  null
);

export function DropdownMenuRadioGroup({
  value,
  onValueChange,
  children,
}: {
  value: string;
  onValueChange: (value: string) => void;
  children: React.ReactNode;
}) {
  return (
    <RadioGroupContext.Provider value={{ value, onValueChange }}>
      <div role="radiogroup" className="space-y-0.5">
        {children}
      </div>
    </RadioGroupContext.Provider>
  );
}

export function DropdownMenuRadioItem({
  value,
  children,
  className,
}: {
  value: string;
  children: React.ReactNode;
  className?: string;
}) {
  const { setOpen } = useDropdownMenu();
  const radioCtx = React.useContext(RadioGroupContext);
  const isSelected = radioCtx?.value === value;

  return (
    <button
      type="button"
      role="radio"
      aria-checked={isSelected}
      onClick={() => {
        radioCtx?.onValueChange(value);
        setOpen(false);
      }}
      className={cn(
        "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-ccis-cream/70",
        isSelected
          ? "bg-ccis-cream font-semibold text-ccis-ink"
          : "text-ccis-espresso",
        className
      )}
    >
      <span className="flex h-4 w-4 shrink-0 items-center justify-center">
        {isSelected && <Check className="h-3.5 w-3.5 text-ccis-orange" />}
      </span>
      <span className="truncate">{children}</span>
    </button>
  );
}

export interface DropdownSelectOption {
  value: string;
  label: string;
}

export function DropdownSelect({
  value,
  onValueChange,
  options,
  label,
  placeholder = "Select an option",
  className,
}: {
  value: string;
  onValueChange: (value: string) => void;
  options: DropdownSelectOption[];
  label?: string;
  placeholder?: string;
  className?: string;
}) {
  const selected = options.find((o) => o.value === value);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="outline"
            className={cn(
              "h-11 w-full justify-between bg-white/90 px-3 font-normal text-ccis-ink",
              className
            )}
          >
            <span className="truncate">{selected?.label ?? placeholder}</span>
            <ChevronDown className="h-4 w-4 shrink-0 opacity-60" />
          </Button>
        }
      />
      <DropdownMenuContent>
        <DropdownMenuGroup>
          {label && <DropdownMenuLabel>{label}</DropdownMenuLabel>}
          <DropdownMenuRadioGroup value={value} onValueChange={onValueChange}>
            {options.map((opt) => (
              <DropdownMenuRadioItem key={opt.value} value={opt.value}>
                {opt.label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
