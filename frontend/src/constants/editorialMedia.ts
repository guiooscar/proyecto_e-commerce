/**
 * Fotografías editoriales centralizadas para secciones de marca (Hero y Editorial).
 * No representan productos del catálogo; los productos provienen exclusivamente de Django.
 * Procedencia: Unsplash (licencia gratuita para uso comercial/editorial).
 */
export interface EditorialFrame {
  url: string;
  alt: string;
  caption: string;
  objectPosition?: string;
}

export const EDITORIAL_MEDIA = {
  hero: {
    url: "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1400&q=85",
    alt: "Editorial de moda minimalista ATELIER con prendas en tonos neutros",
  },
  heroLookbook: [
    {
      url: "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1400&q=85",
      alt: "Editorial de moda minimalista ATELIER con prendas en tonos neutros",
      caption: "Silueta estructurada",
      objectPosition: "object-center",
    },
    {
      url: "https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=1400&q=85",
      alt: "Colección en tonos arena y crudo colgada en perchero minimalista",
      caption: "Materiales nobles",
      objectPosition: "object-center",
    },
    {
      url: "https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=1400&q=85",
      alt: "Editorial de moda contemporánea ATELIER en paleta neutra",
      caption: "Tonos neutros",
      objectPosition: "object-top",
    },
    {
      url: "https://images.unsplash.com/photo-1489987707025-afc232f7ea0f?auto=format&fit=crop&w=1400&q=85",
      alt: "Prendas esenciales dobladas en paleta monocromática y neutra",
      caption: "Esenciales diarios",
      objectPosition: "object-center",
    },
  ] satisfies EditorialFrame[],
  brandStory: {
    url: "https://images.unsplash.com/photo-1441984904996-e0b6ba687e04?auto=format&fit=crop&w=1400&q=85",
    alt: "Espacio editorial y selección de prendas contemporáneas ATELIER",
  },
} as const;
