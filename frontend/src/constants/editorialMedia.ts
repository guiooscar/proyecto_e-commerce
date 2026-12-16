/**
 * Fotografías editoriales centralizadas para secciones de marca (Hero y Editorial).
 * No representan productos del catálogo; los productos provienen exclusivamente de Django.
 * Procedencia: Unsplash (licencia gratuita para uso comercial/editorial).
 */
export const EDITORIAL_MEDIA = {
  hero: {
    url: "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1600&q=85",
    alt: "Editorial de moda minimalista ATELIER con prendas en tonos neutros",
  },
  brandStory: {
    url: "https://images.unsplash.com/photo-1441984904996-e0b6ba687e04?auto=format&fit=crop&w=1400&q=85",
    alt: "Espacio editorial y selección de prendas contemporáneas ATELIER",
  },
} as const;
