import { useEffect, useRef } from "react";

/**
 * Re-runs `callback` whenever the server broadcasts a data change
 * for one of the given scopes (or any scope when omitted).
 */
export default function useRefresh(callback, scopes) {
  const ref = useRef(callback);
  ref.current = callback;

  useEffect(() => {
    const handler = (event) => {
      const scope = event.detail?.scope;
      if (!scopes || !scope || scopes.includes(scope) || scope === "notifications") {
        ref.current?.(event.detail);
      }
    };
    window.addEventListener("es:refresh", handler);
    return () => window.removeEventListener("es:refresh", handler);
  }, [scopes]);
}
