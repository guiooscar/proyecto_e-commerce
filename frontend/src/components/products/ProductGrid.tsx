import { getStaggerDelay, MOTION_STAGGER } from "../../constants/motion";
import type { Product } from "../../types/catalog.types";
import { Reveal } from "../motion/Reveal";
import { ProductCard } from "./ProductCard";

interface ProductGridProps {
  products: Product[];
}

export function ProductGrid({ products }: ProductGridProps) {
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-6 sm:gap-y-12 lg:grid-cols-3 xl:grid-cols-4">
      {products.map((product, index) => (
        <Reveal
          key={product.id}
          delayMs={getStaggerDelay(index, MOTION_STAGGER.productMs)}
        >
          <ProductCard product={product} />
        </Reveal>
      ))}
    </div>
  );
}
