import { cn } from "./ui";

/**
 * EventSphere brand mark (handcrafted SVG: indigo→fuchsia tile with an
 * orbiting globe and sparkle). Used everywhere the brand appears so the
 * identity stays consistent across the app, emails, favicon and documents.
 */
export const Logo = ({ size = 36, className = "", alt = "EventSphere logo" }) => (
  <img
    src="/logo.svg"
    width={size}
    height={size}
    alt={alt}
    draggable="false"
    className={cn("shrink-0 select-none", className)}
  />
);

export default Logo;
