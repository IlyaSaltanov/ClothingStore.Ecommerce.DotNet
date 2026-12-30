import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductGallery, SizePicker } from "../../../components/product-interactions";
import { Breadcrumbs, catalogCrumb, Price } from "../../../components/shop";
import { catalogHref, categoryPath } from "../../../lib/catalog-navigation";
import { genderLabels, seasonLabels } from "../../../lib/contract";
import { canOrderProducts, getProduct, listCategories, listImages, MockError } from "../../../lib/mock-store";

type Props = { params: Promise<{ id: string }> };
export const dynamic = "force-dynamic";

async function findProduct(id: string) {
  try {
    return await getProduct(id);
  } catch (error) {
    if (error instanceof MockError && error.status === 404) notFound();
    throw error;
  }
}

export async function generateMetadata({ params }: Props) {
  const product = await findProduct((await params).id);
  return { title: product.name, description: product.shortDescription };
}

export default async function ProductPage({ params }: Props) {
  const [product, categories] = await Promise.all([findProduct((await params).id), listCategories()]);
  const categoryTrail = [...categoryPath(categories, product.category), product.category];
  return (
    <div className="shell inner-page product-page">
      <Breadcrumbs items={[catalogCrumb, ...categoryTrail.map(({ name, slug }) => ({ label: name, href: catalogHref(null, slug) })), { label: product.name }]} />
      <div className="product-layout">
        <ProductGallery images={listImages(product.images)} name={product.name} />
        <div className="product-info">
          {product.isNew && <span className="new-label">Новинка</span>}
          <h1 className="display-heading">{product.name}</h1>
          <p className="product-lead">{product.shortDescription}</p>
          <Price {...product} />
          <SizePicker available={await canOrderProducts()} key={product.id} productId={product.id} sizes={product.sizes} />
          <section className="product-facts" aria-labelledby="description-title">
            <h2 id="description-title">Описание</h2>
            <p>{product.description}</p>
          </section>
          <section className="product-facts" aria-labelledby="characteristics-title">
            <h2 id="characteristics-title">Характеристики</h2>
            <dl>
              <div><dt>Цвет</dt><dd>{product.color}</dd></div>
              <div><dt>Пол</dt><dd>{genderLabels[product.gender]}</dd></div>
              <div><dt>Сезон</dt><dd>{seasonLabels[product.season]}</dd></div>
              {product.characteristics.map(({ name, value }, index) => <div key={`${name}-${index}`}><dt>{name}</dt><dd>{value}</dd></div>)}
            </dl>
          </section>
          <section className="product-facts" aria-labelledby="product-styles-title">
            <h2 id="product-styles-title">Стили</h2>
            <div className="style-chips">{product.styles.map(({ id, name, slug }) => <Link className="chip" href={catalogHref(slug)} key={id}>{name}</Link>)}</div>
          </section>
        </div>
      </div>
    </div>
  );
}
