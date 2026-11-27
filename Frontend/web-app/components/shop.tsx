import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { imageSource } from "../lib/assets";
import type { ProductCard } from "../lib/contract";

export type Crumb = { label: string; href?: string };

export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav className="breadcrumbs" aria-label="Путь к разделу">
      <ol>
        {items.map(({ label, href }, index) => (
          <li key={`${index}-${label}`}>
            {href ? <Link href={href}>{label}</Link> : <span aria-current="page">{label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export const catalogCrumb = { label: "Каталог", href: "/" };

export function Wordmark() {
  return <Link href="/" className="wordmark" aria-label="ClothingStore — каталог">Clothing<span>Store</span></Link>;
}

const currency = new Intl.NumberFormat("ru-RU", { style: "currency", currency: "RUB", minimumFractionDigits: 0, maximumFractionDigits: 2 });
export const rubles = (price: number) => currency.format(price);

export function Price({ price, oldPrice, discountPercent }: Pick<ProductCard, "price" | "oldPrice" | "discountPercent">) {
  return (
    <div className="price">
      <strong>{rubles(price)}</strong>
      {oldPrice != null && <del aria-label={`Старая цена ${rubles(oldPrice)}`}>{rubles(oldPrice)}</del>}
      {discountPercent != null && <span className="discount" aria-label={`Скидка ${discountPercent}%`}>−{discountPercent}%</span>}
    </div>
  );
}

export function ProductPhoto({ url, alt, sizes, preload = false }: { url: string; alt: string; sizes: string; preload?: boolean }) {
  const src = imageSource(url);
  return <Image src={src} alt={alt} fill sizes={sizes} preload={preload} unoptimized={!src.startsWith("/")} />;
}

export function ProductGrid({ products }: { products: (ProductCard & { previewImageUrl?: string })[] }) {
  const sizes = "(max-width: 580px) 46vw, (max-width: 1023px) 30vw, 21vw";
  return (
    <ul className="product-grid">
      {products.map((product) => (
        <li key={product.id}>
          <article className="product-card">
            <Link className="product-card-link" href={`/products/${product.id}`}>
              <div className="product-plate">
                <ProductPhoto url={product.imageUrl} alt="" sizes={sizes} />
                {product.previewImageUrl && (
                  <div className="product-preview" aria-hidden="true">
                    <ProductPhoto url={product.previewImageUrl} alt="" sizes={sizes} />
                  </div>
                )}
                {product.isNew && <span className="new-label">Новинка</span>}
              </div>
              <h2>{product.name}</h2>
            </Link>
            <p>{product.shortDescription}</p>
            <Price {...product} />
          </article>
        </li>
      ))}
    </ul>
  );
}

export function Pagination({ page, pageSize, total, href }: { page: number; pageSize: number; total: number; href: (page: number) => string }) {
  const last = Math.max(1, Math.ceil(total / pageSize));
  if (last === 1 && page === 1) return null;
  return (
    <nav className="pagination" aria-label="Страницы товаров">
      {page > 1 && <Link className="button button-outline" href={href(Math.min(page - 1, last))}>Предыдущая</Link>}
      <span>Страница {Math.min(page, last)} из {last}</span>
      {page < last && <Link className="button button-outline" href={href(page + 1)}>Следующая</Link>}
    </nav>
  );
}

export function PageHeading({ breadcrumbs, title, children }: { breadcrumbs: Crumb[]; title: string; children?: ReactNode }) {
  return (
    <div className="page-intro">
      {breadcrumbs.length > 0 && <Breadcrumbs items={breadcrumbs} />}
      <h1 className="display-heading">{title}</h1>
      {children}
    </div>
  );
}
