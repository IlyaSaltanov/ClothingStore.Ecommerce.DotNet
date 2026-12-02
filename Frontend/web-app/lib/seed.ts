import type { Category, Gender, Product, Season, Style } from "./contract";
import { catalogAssetOrigin } from "./assets";

export const seedStyles: Style[] = [
  ["Стритвир", "streetwear"],
  ["Кэжуал", "casual"],
  ["Минимализм", "minimal"],
  ["Y2K", "y2k"],
  ["Оверсайз", "oversized"],
  ["Смарт", "smart"],
  ["Винтаж", "vintage"],
].map(([name, slug], index) => ({ id: `6f1c2a40-1b7e-4c1a-9a11-0c1a2b3c4d0${index + 1}`, name, slug }));

const categoryId = (index: number) => `c1000000-0000-4000-8000-${String(index).padStart(12, "0")}`;

export const seedCategories: Category[] = [
  { id: categoryId(1), name: "Обувь", slug: "shoes", parentId: null },
  { id: categoryId(2), name: "Кроссовки", slug: "sneakers", parentId: categoryId(1) },
  { id: categoryId(3), name: "Одежда", slug: "clothing", parentId: null },
  { id: categoryId(4), name: "Худи", slug: "hoodies", parentId: categoryId(3) },
  { id: categoryId(5), name: "Рубашки", slug: "shirts", parentId: categoryId(3) },
  { id: categoryId(6), name: "Джинсы", slug: "jeans", parentId: categoryId(3) },
  { id: categoryId(7), name: "Трикотаж", slug: "knitwear", parentId: categoryId(3) },
  { id: categoryId(8), name: "Аксессуары", slug: "accessories", parentId: null },
  { id: categoryId(9), name: "Кепки", slug: "caps", parentId: categoryId(8) },
  { id: categoryId(10), name: "Сумки", slug: "bags", parentId: categoryId(8) },
];

const novaId = "8a1b2c3d-4e5f-6789-abcd-ef0123456789";
const sizes = {
  clothing: [["XS", 0], ["S", 3], ["M", 7], ["L", 4], ["XL", 2]],
  shoes: [["39", 2], ["40", 0], ["41", 4], ["42", 2], ["43", 3], ["44", 1]],
  one: [["Единый", 8]],
} as const;

type Fixture = {
  asset: string;
  name: string;
  short: string;
  description: string;
  price: number;
  oldPrice?: number;
  isNew?: boolean;
  popular?: number;
  gender?: Gender;
  season: Season;
  color: string;
  category: string;
  styles: string[];
  sizes: keyof typeof sizes;
  material: string;
};

const fixtures: Fixture[] = [
  { asset: "nova", name: "Кроссовки «Nova»", short: "Белые кроссовки на каждый день", description: "Низкий силуэт, мягкий ворот и светлая подошва. Сочетаются с джинсами и широкими брюками.", price: 11990, oldPrice: 14990, isNew: true, popular: 10, season: "demi", color: "белый", category: "sneakers", styles: ["streetwear", "casual", "minimal"], sizes: "shoes", material: "кожа и текстиль" },
  { asset: "hoodie", name: "Худи «Графит»", short: "Свободное худи с карманом-кенгуру", description: "Меланжевый футер, спущенная линия плеч и плотные манжеты. Капюшон регулируется шнурком.", price: 5490, isNew: true, popular: 6, season: "winter", color: "серый", category: "hoodies", styles: ["streetwear", "oversized", "casual"], sizes: "clothing", material: "хлопковый футер" },
  { asset: "overshirt", name: "Куртка-рубашка «Олива»", short: "Плотный хлопок и накладные карманы", description: "Два нагрудных кармана на пуговицах. Свободный крой позволяет носить рубашку поверх футболки или свитера.", price: 6990, oldPrice: 8490, isNew: true, popular: 4, gender: "male", season: "demi", color: "оливковый", category: "shirts", styles: ["streetwear", "minimal", "oversized"], sizes: "clothing", material: "хлопковая саржа" },
  { asset: "cobalt-cap", name: "Кепка «Кобальт»", short: "Классическая кепка из хлопка", description: "Изогнутый козырёк и регулируемая застёжка. Плотная ткань держит форму.", price: 2290, isNew: true, popular: 3, season: "summer", color: "синий", category: "caps", styles: ["streetwear", "y2k"], sizes: "one", material: "хлопок" },
  { asset: "jeans", name: "Джинсы «Индиго»", short: "Прямой крой и тёмный деним", description: "Прямые штанины, контрастная строчка и пять карманов. Плотный деним держит силуэт.", price: 6490, popular: 9, gender: "male", season: "demi", color: "синий", category: "jeans", styles: ["casual", "minimal", "vintage"], sizes: "clothing", material: "хлопковый деним" },
  { asset: "polo", name: "Поло «Бордо»", short: "Вязаное поло с коротким рукавом", description: "Мягкий трикотаж, отложной воротник и планка на пуговицах. Подходит к чиносам и прямым джинсам.", price: 4590, popular: 7, gender: "male", season: "summer", color: "бордовый", category: "knitwear", styles: ["smart", "vintage", "casual"], sizes: "clothing", material: "хлопковый трикотаж" },
  { asset: "crossbody", name: "Сумка «Мокко»", short: "Компактная сумка через плечо", description: "Основное отделение и передний карман на молнии. Длину ремня можно отрегулировать.", price: 3290, popular: 8, season: "demi", color: "коричневый", category: "bags", styles: ["minimal", "casual", "streetwear"], sizes: "one", material: "нейлон" },
  { asset: "terracotta", name: "Рубашка «Терракота»", short: "Укороченная рубашка с коротким рукавом", description: "Свободные рукава и один нагрудный карман. Укороченный подол хорошо сочетается с высокой посадкой.", price: 3990, isNew: true, gender: "female", season: "summer", color: "терракотовый", category: "shirts", styles: ["casual", "y2k", "vintage"], sizes: "clothing", material: "хлопок" },
  { asset: "cobalt-sneakers", name: "Кроссовки «Кобальт»", short: "Белая сетка и кобальтовые вставки", description: "Сетчатый верх, цветные накладки и светлая подошва. Низкий силуэт оставляет щиколотку открытой.", price: 8790, oldPrice: 9990, popular: 5, season: "demi", color: "бело-синий", category: "sneakers", styles: ["streetwear", "y2k"], sizes: "shoes", material: "текстиль и искусственная кожа" },
  { asset: "striped-knit", name: "Свитер «Полоска»", short: "Вязаный свитер в широкую полоску", description: "Светлые и графитовые полосы, круглая горловина и широкие манжеты. Свободная посадка.", price: 5590, gender: "female", season: "winter", color: "молочно-графитовый", category: "knitwear", styles: ["oversized", "smart", "vintage"], sizes: "clothing", material: "хлопок и шерсть" },
  { asset: "sand-cap", name: "Кепка «Песок»", short: "Кепка из выстиранного хлопка", description: "Матовый хлопок с лёгким винтажным эффектом, изогнутый козырёк и регулируемая застёжка.", price: 2190, oldPrice: 2590, season: "summer", color: "песочный", category: "caps", styles: ["casual", "minimal", "vintage"], sizes: "one", material: "хлопок" },
];

export function discountPercent(price: number, oldPrice?: number | null) {
  return oldPrice == null ? null : Math.round(((oldPrice - price) / oldPrice) * 100);
}

export const seedProducts = fixtures.map((fixture, index): Product => ({
  id: index === 0 ? novaId : `a9000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
  name: fixture.name,
  shortDescription: fixture.short,
  description: fixture.description,
  price: fixture.price,
  oldPrice: fixture.oldPrice ?? null,
  discountPercent: discountPercent(fixture.price, fixture.oldPrice),
  isNew: fixture.isNew ?? false,
  gender: fixture.gender ?? "unisex",
  season: fixture.season,
  color: fixture.color,
  category: seedCategories.find(({ slug }) => slug === fixture.category)!,
  styles: seedStyles.filter(({ slug }) => fixture.styles.includes(slug)),
  images: (fixture.asset === "nova" ? ["nova", "nova-top"] : [fixture.asset]).map((asset, sortOrder) => ({
    url: `${catalogAssetOrigin}/images/catalog/${asset}.webp`,
    sortOrder,
  })),
  sizes: sizes[fixture.sizes].map(([size, inventory]) => ({ size, inventory })),
  characteristics: [{ name: fixture.sizes === "shoes" ? "Верх" : "Материал", value: fixture.material }],
}));

export const seedPopularity = new Map(seedProducts.map(({ id }, index) => [id, fixtures[index].popular ?? 0]));
