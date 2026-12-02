"use client";

import Link from "next/link";
import { useActionState, useState, type ReactNode } from "react";
import { signIn, submitProduct, submitTaxonomy } from "../app/admin/actions";
import { genderLabels, seasonLabels, type ApiError, type Category, type Product, type Style } from "../lib/contract";

function ActionError({ error }: { error: ApiError | null }) {
  return error && <p className="form-message form-error" role="alert">{error.message}</p>;
}

function Submit({ pending, children }: { pending: boolean; children: ReactNode }) {
  return <button className="button button-blue" type="submit" disabled={pending}>{pending ? "Сохраняем…" : children}</button>;
}

export function LoginForm() {
  const [error, action, pending] = useActionState(signIn, null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  return (
    <form className="admin-form login-form" action={action}>
      <label>Электронная почта<input name="email" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
      <label>Пароль<input name="password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} /></label>
      <ActionError error={error} />
      <div className="form-actions"><button className="button button-blue" disabled={pending}>{pending ? "Входим…" : "Войти"}</button></div>
    </form>
  );
}

function SelectChevron() {
  return (
    <svg className="select-chevron" width="12" height="8" viewBox="0 0 12 8" fill="none" aria-hidden="true">
      <path d="M1.5 1.75L6 6.25L10.5 1.75" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function TaxonomyForm({ kind, categories = [] }: { kind: "styles" | "categories"; categories?: Category[] }) {
  const [error, action, pending] = useActionState(submitTaxonomy.bind(null, kind), null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [parentId, setParentId] = useState("");
  return (
    <form className="admin-form" action={action}>
      <label>Название<input name="name" required value={name} onChange={(event) => setName(event.target.value)} /></label>
      <label>Адрес в каталоге<input name="slug" required value={slug} onChange={(event) => setSlug(event.target.value)} pattern="[a-z0-9]+(?:\x2d[a-z0-9]+)*" aria-describedby="slug-hint" /><small id="slug-hint">Строчные латинские буквы, цифры и дефис.</small></label>
      {kind === "categories" && (
        <label><span id="parent-category-label">Родительская категория</span>
          <span className="select-wrap">
            <select name="parentId" aria-labelledby="parent-category-label" value={parentId} onChange={(event) => setParentId(event.target.value)}>
              <option value="">Нет</option>
              {categories.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select>
            <SelectChevron />
          </span>
        </label>
      )}
      <ActionError error={error} />
      <div className="form-actions"><Submit pending={pending}>{kind === "styles" ? "Создать стиль" : "Создать категорию"}</Submit></div>
    </form>
  );
}

type Draft = {
  name: string; shortDescription: string; description: string; price: string; oldPrice: string;
  categoryId: string; styleIds: string[]; gender: string; season: string; color: string; isNew: boolean;
  images: { url: string; sortOrder: string }[];
  sizes: { size: string; inventory: string }[];
  characteristics: { name: string; value: string }[];
};

function productDraft(product?: Product): Draft {
  return {
    name: product?.name ?? "",
    shortDescription: product?.shortDescription ?? "",
    description: product?.description ?? "",
    price: String(product?.price ?? ""),
    oldPrice: String(product?.oldPrice ?? ""),
    categoryId: product?.category.id ?? "",
    styleIds: product?.styles.map(({ id }) => id) ?? [],
    gender: product?.gender ?? "",
    season: product?.season ?? "",
    color: product?.color ?? "",
    isNew: product?.isNew ?? false,
    images: product?.images.map(({ url, sortOrder }) => ({ url, sortOrder: String(sortOrder) })) ?? [{ url: "", sortOrder: "0" }],
    sizes: product?.sizes.map(({ size, inventory }) => ({ size, inventory: String(inventory) })) ?? [{ size: "", inventory: "0" }],
    characteristics: product?.characteristics ?? [],
  };
}

function replaceRow<T>(rows: T[], index: number, row: T) {
  return rows.map((item, position) => index === position ? row : item);
}

function RemoveRow({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return <button type="button" className="text-link remove-row" onClick={onClick}>{children}</button>;
}

export function ProductForm({ product, categories, styles }: { product?: Product; categories: Category[]; styles: Style[] }) {
  const [error, action, pending] = useActionState(submitProduct.bind(null, product?.id), null);
  const [draft, setDraft] = useState(() => productDraft(product));
  const set = <Key extends keyof Draft>(key: Key, value: Draft[Key]) => setDraft((previous) => ({ ...previous, [key]: value }));
  const nextSortOrder = draft.images.reduce((next, { sortOrder }) => Math.max(next, Number(sortOrder) + 1), 0);

  return (
    <form className="admin-form product-form" action={action}>
      <fieldset className="form-section">
        <legend>Основное</legend>
        <div className="form-grid">
          <label className="full">Название<input name="name" required value={draft.name} onChange={(event) => set("name", event.target.value)} /></label>
          <label className="full">Краткое описание<input name="shortDescription" required value={draft.shortDescription} onChange={(event) => set("shortDescription", event.target.value)} /></label>
          <label className="full">Описание<textarea name="description" rows={4} required value={draft.description} onChange={(event) => set("description", event.target.value)} /></label>
          <label>Цена, ₽<input name="price" type="number" min="0.01" step="any" required value={draft.price} onChange={(event) => set("price", event.target.value)} /></label>
          <label>Старая цена, ₽<input name="oldPrice" type="number" min="0" step="any" value={draft.oldPrice} onChange={(event) => set("oldPrice", event.target.value)} /></label>
          <label><span id="product-category-label">Категория</span>
            <span className="select-wrap">
              <select name="categoryId" aria-labelledby="product-category-label" required value={draft.categoryId} onChange={(event) => set("categoryId", event.target.value)}>
                <option value="">Выберите категорию</option>
                {categories.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
              </select>
              <SelectChevron />
            </span>
          </label>
          <label>Цвет<input name="color" required value={draft.color} onChange={(event) => set("color", event.target.value)} /></label>
          <label><span id="product-gender-label">Пол</span>
            <span className="select-wrap">
              <select name="gender" aria-labelledby="product-gender-label" required value={draft.gender} onChange={(event) => set("gender", event.target.value)}>
                <option value="">Выберите пол</option>
                {Object.entries(genderLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
              <SelectChevron />
            </span>
          </label>
          <label><span id="product-season-label">Сезон</span>
            <span className="select-wrap">
              <select name="season" aria-labelledby="product-season-label" required value={draft.season} onChange={(event) => set("season", event.target.value)}>
                <option value="">Выберите сезон</option>
                {Object.entries(seasonLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
              <SelectChevron />
            </span>
          </label>
          <label className="check-label full"><input name="isNew" type="checkbox" checked={draft.isNew} onChange={(event) => set("isNew", event.target.checked)} /> Показывать в новинках</label>
        </div>
      </fieldset>

      <fieldset className="form-section">
        <legend>Стили</legend>
        <p>Выберите хотя бы один стиль.</p>
        <div className="checkbox-grid">
          {styles.map(({ id, name }) => (
            <label className="check-label" key={id}>
              <input name="styleIds" type="checkbox" value={id} checked={draft.styleIds.includes(id)} onChange={(event) => set("styleIds", event.target.checked ? [...draft.styleIds, id] : draft.styleIds.filter((value) => value !== id))} /> {name}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="form-section">
        <legend>Фотографии</legend>
        <p>Первым показывается фото с наименьшим порядковым номером.</p>
        {draft.images.map((image, index) => (
          <div className="repeat-row photo-row" key={index}>
            <label>URL фото {index + 1}<input type="url" name="imageUrl" required value={image.url} onChange={(event) => set("images", replaceRow(draft.images, index, { ...image, url: event.target.value }))} /></label>
            <label>Порядок<input type="number" name="sortOrder" required min="0" step="1" value={image.sortOrder} onChange={(event) => set("images", replaceRow(draft.images, index, { ...image, sortOrder: event.target.value }))} /></label>
            {draft.images.length > 1 && <RemoveRow onClick={() => set("images", draft.images.filter((_, position) => position !== index))}>Убрать фото {index + 1}</RemoveRow>}
          </div>
        ))}
        <button type="button" className="button button-outline" onClick={() => set("images", [...draft.images, { url: "", sortOrder: String(nextSortOrder) }])}>Добавить фото</button>
      </fieldset>

      <fieldset className="form-section">
        <legend>Размеры и остатки</legend>
        <p>Нулевой остаток означает, что размера нет в наличии.</p>
        {draft.sizes.map((size, index) => (
          <div className="repeat-row" key={index}>
            <label>Размер {index + 1}<input name="size" required value={size.size} onChange={(event) => set("sizes", replaceRow(draft.sizes, index, { ...size, size: event.target.value }))} /></label>
            <label>Остаток<input type="number" name="inventory" min="0" step="1" required value={size.inventory} onChange={(event) => set("sizes", replaceRow(draft.sizes, index, { ...size, inventory: event.target.value }))} /></label>
            {draft.sizes.length > 1 && <RemoveRow onClick={() => set("sizes", draft.sizes.filter((_, position) => position !== index))}>Убрать размер {index + 1}</RemoveRow>}
          </div>
        ))}
        <button type="button" className="button button-outline" onClick={() => set("sizes", [...draft.sizes, { size: "", inventory: "0" }])}>Добавить размер</button>
      </fieldset>

      <fieldset className="form-section">
        <legend>Характеристики</legend>
        {draft.characteristics.map((characteristic, index) => (
          <div className="repeat-row" key={index}>
            <label>Название {index + 1}<input name="characteristicName" required value={characteristic.name} onChange={(event) => set("characteristics", replaceRow(draft.characteristics, index, { ...characteristic, name: event.target.value }))} /></label>
            <label>Значение<input name="characteristicValue" required value={characteristic.value} onChange={(event) => set("characteristics", replaceRow(draft.characteristics, index, { ...characteristic, value: event.target.value }))} /></label>
            <RemoveRow onClick={() => set("characteristics", draft.characteristics.filter((_, position) => position !== index))}>Убрать характеристику {index + 1}</RemoveRow>
          </div>
        ))}
        <button type="button" className="button button-outline" onClick={() => set("characteristics", [...draft.characteristics, { name: "", value: "" }])}>Добавить характеристику</button>
      </fieldset>

      <ActionError error={error} />
      <div className="form-actions">
        <Submit pending={pending}>{product ? "Сохранить изменения" : "Опубликовать товар"}</Submit>
        <Link className="text-link" href="/admin">Отменить</Link>
      </div>
    </form>
  );
}
