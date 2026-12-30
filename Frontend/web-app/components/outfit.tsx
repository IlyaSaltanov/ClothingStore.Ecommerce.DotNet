"use client";

import { useState } from "react";
import type { outfitProducts } from "../lib/mock-store";
import { ProductGrid, rubles } from "./shop";

type Products = Awaited<ReturnType<typeof outfitProducts>>;

function combinations(products: Products) {
  const tops = products.filter(p => ["hoodies", "shirts", "knitwear"].includes(p.category));
  const jeans = products.filter(p => p.category === "jeans");
  const shoes = products.filter(p => p.category === "sneakers");
  const options: Products[] = [];
  for (const top of tops) {
    for (const bottom of jeans) {
      const pair = [top, bottom];
      if (!compatible(pair)) continue;
      const footwear = shoes.filter(shoe => compatible([...pair, shoe]));
      if (footwear.length) {
        for (const shoe of footwear) options.push([...pair, shoe]);
      } else options.push(pair);
    }
  }
  return options;
}

function compatible(items: Products) {
  const genders = new Set(items.map(item => item.gender).filter(gender => gender !== "unisex"));
  return genders.size <= 1 && items[0].styles.some(style => items.every(item => item.styles.includes(style)));
}

export function Outfit({ products }: { products: Products }) {
  const [index, setIndex] = useState<number>();
  const options = combinations(products);
  const look = index === undefined ? undefined : options[index];
  if (!options.length) return <p className="outfit-actions">Пока нет подходящего верха и джинсов в наличии.</p>;
  function generate() {
    if (options.length === 1) return setIndex(0);
    const next = Math.floor(Math.random() * (options.length - (look ? 1 : 0)));
    setIndex(index !== undefined && next >= index ? next + 1 : next);
  }
  return <>
    <div className="outfit-actions">
      <p>Верх и джинсы в одном стиле. Добавим кроссовки, если они подходят.</p>
      {(!look || options.length > 1) && <button className="button button-blue" onClick={generate}>{look ? "Другой образ" : "Подобрать образ"}</button>}
    </div>
    {look && <>
      <ProductGrid products={look} />
      <h2 aria-live="polite">Весь образ · {rubles(look.reduce((sum, item) => sum + item.price, 0))}</h2>
    </>}
  </>;
}
