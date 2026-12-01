// From AI Elements (https://ai-sdk.dev/elements). The original animates the
// highlight with the `motion` library; this one uses a CSS animation
// (`.shimmer` in global.css) so the chat does not ship an animation runtime.
import { cn } from "@/lib/utils";
import { type CSSProperties, type ElementType, memo } from "react";

export type TextShimmerProps = {
  children: string;
  as?: ElementType;
  className?: string;
  /** Seconds for one pass of the highlight. */
  duration?: number;
  /** Width of the highlight, in pixels per character. */
  spread?: number;
};

const ShimmerComponent = ({
  children,
  as: Component = "p",
  className,
  duration = 2,
  spread = 2,
}: TextShimmerProps) => (
  <Component
    className={cn("shimmer", className)}
    style={
      {
        "--shimmer-spread": `${(children?.length ?? 0) * spread}px`,
        "--shimmer-duration": `${duration}s`,
      } as CSSProperties
    }
  >
    {children}
  </Component>
);

export const Shimmer = memo(ShimmerComponent);
