import { ProductEditor } from "../../../../../components/product-editor";

export const metadata = { title: "Редактировать товар · Панель администратора" };

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  return <ProductEditor id={(await params).id} />;
}
