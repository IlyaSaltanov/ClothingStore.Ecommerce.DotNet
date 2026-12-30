import { Outfit } from "../../components/outfit";
import { outfitProducts } from "../../lib/mock-store";

export const dynamic = "force-dynamic";

export default async function OutfitPage() {
  return <div className="shell inner-page">
    <h1 className="display-heading">Случайный образ</h1>
    <Outfit products={await outfitProducts()} />
  </div>;
}
