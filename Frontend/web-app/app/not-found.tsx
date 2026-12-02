import Link from "next/link";
import { catalogCrumb, PageHeading } from "../components/shop";

export default function NotFound() {
  return (
    <div className="shell inner-page short-page">
      <PageHeading breadcrumbs={[catalogCrumb, { label: "Страница не найдена" }]} title="Страница не найдена" />
      <p>Перейдите в каталог, чтобы выбрать стиль или товар.</p>
      <Link className="button button-blue" href="/">В каталог</Link>
    </div>
  );
}
