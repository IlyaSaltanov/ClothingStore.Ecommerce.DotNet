import Form from "next/form";
import Link from "next/link";
import { catalogCrumb, PageHeading, Pagination, Price, ProductPhoto } from "../../../components/shop";
import { requireAdminSession } from "../../../lib/admin-session";
import { getQuery, type SearchParams, withQuery } from "../../../lib/catalog-navigation";
import { listAdminProducts, listImages, MockError } from "../../../lib/mock-store";

export const metadata = { title: "Товары · Панель администратора" };

export default async function AdminProductsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [token, search] = await Promise.all([requireAdminSession(), searchParams]);
  const query = getQuery(search);
  const result = await listAdminProducts(token, query).catch((error: unknown) => {
    if (error instanceof MockError && error.status === 400) return listAdminProducts(token, new URLSearchParams());
    throw error;
  });
  return (
    <div className="inner-page admin-content">
      <PageHeading breadcrumbs={[catalogCrumb, { label: "Панель администратора" }]} title="Товары" />
      <div className="admin-toolbar">
        <p>Всего товаров: {result.total}</p>
        <Link href="/admin/products/new" className="button button-blue">Опубликовать товар</Link>
      </div>
      <Form className="form-actions admin-search" action="/admin">
        <input type="search" name="name" aria-label="Название товара" placeholder="Поиск по названию" defaultValue={query.get("name") ?? ""} />
        <label><input type="checkbox" name="stock" value="empty" defaultChecked={query.get("stock") === "empty"} /> Нет в наличии</label>
        <button className="button button-outline">Найти</button>
        <Link href="/admin">Сбросить</Link>
      </Form>
      {search.created === "1" && <p className="form-message form-success" role="status">Товар опубликован.</p>}
      {search.updated === "1" && <p className="form-message form-success" role="status">Изменения сохранены.</p>}
      {result.items.length > 0 ? (
        <ul className="admin-product-list">
          {result.items.map((product) => (
            <li key={product.id}>
              <div className="admin-thumb"><ProductPhoto url={listImages(product.images)[0].url} alt="" sizes="84px" /></div>
              <div className="admin-product-name"><Link href={`/products/${product.id}`}>{product.name}</Link><span>{product.category.name}</span></div>
              <Price {...product} />
              <p className="admin-inventory">В наличии: {product.sizes.reduce((amount, { inventory }) => amount + inventory, 0)} шт.</p>
              <Link className="button button-outline" href={`/admin/products/${product.id}`} aria-label={`Редактировать «${product.name}»`}>Редактировать</Link>
            </li>
          ))}
        </ul>
      ) : <p className="empty-state">На этой странице нет товаров.</p>}
      <Pagination {...result} href={(page) => {
        const next = new URLSearchParams(query);
        next.set("page", String(page));
        return withQuery("/admin", next);
      }} />
    </div>
  );
}
