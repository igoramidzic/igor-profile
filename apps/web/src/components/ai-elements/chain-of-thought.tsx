// From AI Elements (https://ai-sdk.dev/elements), trimmed to the collapsible
// trail of steps. Used to show what the agent is doing while it works.
import { useControllableState } from "@radix-ui/react-use-controllable-state";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import type { ComponentProps, ReactNode } from "react";
import { createContext, memo, useContext, useMemo } from "react";

type ChainOfThoughtContextValue = {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
};

const ChainOfThoughtContext = createContext<ChainOfThoughtContextValue | null>(null);

const useChainOfThought = () => {
  const context = useContext(ChainOfThoughtContext);
  if (!context) {
    throw new Error("ChainOfThought components must be used within ChainOfThought");
  }
  return context;
};

export type ChainOfThoughtProps = ComponentProps<"div"> & {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
};

export const ChainOfThought = memo(
  ({ className, open, defaultOpen = false, onOpenChange, children, ...props }: ChainOfThoughtProps) => {
    const [isOpen, setIsOpen] = useControllableState({
      prop: open,
      defaultProp: defaultOpen,
      onChange: onOpenChange,
    });
    const value = useMemo(() => ({ isOpen, setIsOpen }), [isOpen, setIsOpen]);

    return (
      <ChainOfThoughtContext.Provider value={value}>
        <div className={cn("not-prose", className)} {...props}>
          {children}
        </div>
      </ChainOfThoughtContext.Provider>
    );
  }
);

export type ChainOfThoughtHeaderProps = ComponentProps<typeof CollapsibleTrigger> & {
  icon?: ReactNode;
};

export const ChainOfThoughtHeader = memo(
  ({ className, children, icon, ...props }: ChainOfThoughtHeaderProps) => {
    const { isOpen, setIsOpen } = useChainOfThought();

    return (
      <Collapsible onOpenChange={setIsOpen} open={isOpen}>
        <CollapsibleTrigger
          className={cn(
            "group/cot flex max-w-full cursor-pointer items-center gap-2 rounded-md text-muted-foreground text-sm transition-colors hover:text-foreground",
            className
          )}
          {...props}
        >
          {icon}
          <span className="min-w-0 truncate text-left">{children}</span>
          <svg
            aria-hidden="true"
            className={cn(
              "size-3.5 shrink-0 opacity-60 transition-transform duration-200",
              isOpen ? "rotate-180" : "rotate-0"
            )}
            fill="none"
            viewBox="0 0 18 18"
          >
            <polyline
              points="15.25 6.5 9 12.75 2.75 6.5"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.5"
            />
          </svg>
        </CollapsibleTrigger>
      </Collapsible>
    );
  }
);

export type ChainOfThoughtStepProps = Omit<ComponentProps<"div">, "children"> & {
  icon: ReactNode;
  label: ReactNode;
  status?: "complete" | "active";
  /** Hide the line that joins this step to the next one. */
  last?: boolean;
  children?: ReactNode;
};

export const ChainOfThoughtStep = memo(
  ({ className, icon, label, status = "complete", last = false, children, ...props }: ChainOfThoughtStepProps) => (
    <div
      className={cn(
        "relative flex gap-2.5 pb-3.5 text-sm last:pb-0",
        status === "active" ? "text-foreground" : "text-muted-foreground",
        "fade-in-0 slide-in-from-top-1 animate-in duration-300",
        className
      )}
      {...props}
    >
      {!last && (
        <div className="absolute top-6 bottom-0.5 left-[0.5625rem] w-px bg-border" />
      )}
      <div className="relative z-10 mt-px grid size-[1.1875rem] shrink-0 place-items-center">
        {icon}
      </div>
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="leading-5">{label}</div>
        {children}
      </div>
    </div>
  )
);

export type ChainOfThoughtContentProps = ComponentProps<typeof CollapsibleContent>;

export const ChainOfThoughtContent = memo(
  ({ className, children, ...props }: ChainOfThoughtContentProps) => {
    const { isOpen } = useChainOfThought();

    return (
      <Collapsible open={isOpen}>
        <CollapsibleContent
          className={cn(
            "mt-3 overflow-hidden",
            "data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down",
            className
          )}
          {...props}
        >
          {children}
        </CollapsibleContent>
      </Collapsible>
    );
  }
);

ChainOfThought.displayName = "ChainOfThought";
ChainOfThoughtHeader.displayName = "ChainOfThoughtHeader";
ChainOfThoughtStep.displayName = "ChainOfThoughtStep";
ChainOfThoughtContent.displayName = "ChainOfThoughtContent";
