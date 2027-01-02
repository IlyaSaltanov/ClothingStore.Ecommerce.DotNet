"use client";

import Link from "next/link";
import { useCustomerSession } from "./customer-session";
import { shopping } from "../lib/shopping";
import Image from "next/image";
import { useState } from "react";
import { imageSource } from "../lib/assets";
import type { ProductImage, ProductSize } from "../lib/contract";
import { sortProductSizes } from "../lib/catalog-sizes";

export function ProductGallery({ images, name }: { images: ProductImage[]; name: string }) {
  const [active, setActive] = useState(0);
  const photo = images[active];
  if (!photo) return null;
  const src = imageSource(photo.url);
  return (
    <div className="product-gallery">
      <div className="gallery-plate">
        <Image
          src={src}
          alt={`${name}, фото ${active + 1}`}
          fill
          sizes="(max-width: 760px) calc(100vw - 3rem), (max-width: 1480px) 47vw, 700px"
          preload={active === 0}
          loading={active === 0 ? undefined : "eager"}
          fetchPriority={active === 0 ? "high" : undefined}
          unoptimized={!src.startsWith("/")}
        />
      </div>
      {images.length > 1 && (
        <div className="gallery-thumbnails" aria-label="Фотографии товара">
          {images.map(({ url }, index) => {
            const source = imageSource(url);
            return (
              <button type="button" key={index} aria-label={`Показать фото ${index + 1}`} aria-pressed={index === active} onClick={() => setActive(index)}>
                <Image src={source} alt="" fill sizes="76px" unoptimized={!source.startsWith("/")} />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function SizePicker({ sizes, productId, available }: { available: boolean; productId: string; sizes: ProductSize[] }) {
  const { session, loading } = useCustomerSession();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  async function add() {
    if (!session || !selected || busy || !inStock) return;
    setBusy(true);
    try {
      await shopping(session.customer.id, "add", { productId, size: selected, quantity: 1 });
      setMessage("Добавлено в корзину");
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const orderedSizes = sortProductSizes(sizes);
  const inStock = orderedSizes.some(({ inventory }) => inventory > 0);
  return (
    <div className="size-picker">
      <h2>Размеры</h2>
      <div className="size-list" role="group" aria-label="Размеры товара">
        {orderedSizes.map(({ size, inventory }, index) => (
          <button className="chip" type="button" key={`${size}-${index}`} disabled={!inventory} aria-pressed={selected === size} onClick={() => { setSelected(size); setMessage(""); }} title={!inventory ? "Нет в наличии" : undefined}>{size}</button>
        ))}
      </div>
      {!available ? <p>Демонстрационный каталог. Покупки доступны при подключении магазина.</p> : session ? <button className="button button-blue" disabled={!selected || busy} onClick={add}>
        {busy ? "Добавляем…" : "В корзину"}
      </button> : !loading && <Link className="button button-blue" href="/account">Войти для покупки</Link>}
      {message === "Добавлено в корзину" && <Link className="button button-outline" href="/cart">К корзине</Link>}
      <p role="status">{message || (selected ? `Размер ${selected} в наличии` : inStock ? "Выберите размер, чтобы проверить наличие" : "Нет в наличии")}</p>
    </div>
  );
}
