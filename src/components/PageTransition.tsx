import { ViewTransition, type ReactNode } from "react";

/**
 * Slides a page in from the right when you go deeper, and from the left when you go
 * back (links tagged "nav-forward" / "nav-back"). Other updates don't animate.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition
      enter={{ "nav-forward": "nav-forward", "nav-back": "nav-back", default: "none" }}
      exit={{ "nav-forward": "nav-forward", "nav-back": "nav-back", default: "none" }}
      default="none"
    >
      {children}
    </ViewTransition>
  );
}
