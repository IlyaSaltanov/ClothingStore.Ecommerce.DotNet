import { notFound } from "next/navigation";
import { ProductForm } from "./admin-forms";
import { catalogCrumb, PageHeading } from "./shop";
import { requireAdminSession } from "../lib/admin-session";
import { getProduct, listCategories, listStyles, MockError } from "../lib/mock-store";

export async function ProductEditor({ id }: { id?: string }) {
  await requireAdminSession();
  const [styles, categories, product] = await Promise.all([
    listStyles(), listCategories(), id ? getProduct(id).catch((error: unknown) => {
      if (error instanceof MockError && error.status === 404) notFound();
      throw error;
    }) : undefined,
  ]);
  const title = product ? "Редактировать товар" : "Новый товар";
  return (
    <div className="inner-page admin-content">
      <PageHeading breadcrumbs={[catalogCrumb, { label: "Панель администратора", href: "/admin" }, { label: title }]} title={title}>
        {product && <p className="editor-product-name">{product.name}</p>}
      </PageHeading>
      <ProductForm product={product} categories={categories} styles={styles} />
    </div>
  );
}
