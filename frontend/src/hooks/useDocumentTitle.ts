import { useEffect } from "react";

const BASE_TITLE = "ATELIER — Moda Contemporánea";

export function useDocumentTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} | ATELIER` : BASE_TITLE;
    return () => {
      document.title = BASE_TITLE;
    };
  }, [title]);
}
