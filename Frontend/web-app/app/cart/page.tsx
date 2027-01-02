"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useCustomerSession } from "../../components/customer-session";
import { ProductPhoto, rubles } from "../../components/shop";
import { shopping } from "../../lib/shopping";

type Item = {
  productId: string; size: string; quantity: number; inventory: number;
  price: number; name: string; image?: string;
};
type Cart = { items: Item[] };
type Order = { id: string; status: string; total: number; address: string; lines: Pick<Item, "name" | "size" | "quantity">[] };
type Checkout = { order: Order; paymentId: string };

export default function CartPage() {
  const { session, loading } = useCustomerSession();
  return <div className="shell inner-page">
    <h1 className="display-heading">Корзина</h1>
    {session ? <Basket key={session.customer.id} customerId={session.customer.id} /> :
      !loading && <Link className="button button-blue" href="/account">Войти в аккаунт</Link>}
  </div>;
}

function Basket({ customerId }: { customerId: string }) {
  const [cart, setCart] = useState<Cart>();
  const [orders, setOrders] = useState<Order[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const paymentKey = (id: string) => "payment:" + customerId + ":" + id;

  useEffect(() => {
    let active = true;
    Promise.all([shopping<Cart>(customerId, "cart"), shopping<Order[]>(customerId, "orders")])
      .then(([basket, history]) => {
        if (active) {
          setCart(basket);
          setOrders(history);
        }
      }).catch(error => { if (active) setError(error.message); });
    return () => { active = false; };
  }, [customerId]);

  async function run(operation: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await operation();
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function change({ productId, size }: Item, quantity: number) {
    return run(async () => {
      await shopping(customerId, quantity ? "change" : "remove", { productId, size, quantity });
      setCart(await shopping<Cart>(customerId, "cart"));
    });
  }

  function checkout(address: string) {
    return run(async () => {
      const { order, paymentId } = await shopping<Checkout>(customerId, "checkout", { address });
      setCart({ items: [] });
      setOrders([order, ...orders]);
      localStorage.setItem(paymentKey(order.id), paymentId);
    });
  }

  function finish(orderId: string, pay: boolean) {
    return run(async () => {
      const paymentId = localStorage.getItem(paymentKey(orderId));
      const updated = await shopping<Order>(customerId, pay ? "pay" : "cancel", { orderId, paymentId });
      setOrders(orders.map(order => order.id === orderId ? updated : order));
      localStorage.removeItem(paymentKey(orderId));
      setNotice(pay ? "Оплата прошла успешно" : "Оплата отклонена. Заказ отменён, товары вернулись в продажу.");
    });
  }

  const items = cart?.items ?? [];
  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  return <div className="basket" aria-busy={busy}>
    {error && <p className="form-error" role="alert">{error} <button className="account-switch" onClick={() => window.location.reload()}>Обновить</button></p>}
    {notice && <p role="status">{notice}</p>}
    {!cart && !error && <p>Загружаем корзину…</p>}
    {cart && !items.length && <p>В корзине пока пусто. <Link href="/">Перейти в каталог</Link></p>}
    {items.map(item => <article className="basket-line" key={item.productId + item.size}>
      <Link href={`/products/${item.productId}`} className="basket-photo">
        {item.image && <ProductPhoto url={item.image} alt={item.name} sizes="110px" />}
      </Link>
      <div>
        <strong>{item.name}</strong>
        <p>Размер {item.size} · {rubles(item.price)}</p>
        {item.inventory < item.quantity && <p className="form-error">Осталось {item.inventory} шт.</p>}
        <button className="account-switch" disabled={busy} onClick={() => change(item, 0)}>Удалить</button>
      </div>
      <div className="shop-links">
        <button className="chip" aria-label="Уменьшить" disabled={busy || item.quantity <= 1} onClick={() => change(item, item.quantity - 1)}>−</button>
        {item.quantity}
        <button className="chip" aria-label="Увеличить" disabled={busy || item.quantity >= item.inventory} onClick={() => change(item, item.quantity + 1)}>+</button>
      </div>
      <strong>{rubles(item.quantity * item.price)}</strong>
    </article>)}
    {!!items.length && <form className="checkout" onSubmit={event => {
      event.preventDefault();
      checkout(String(new FormData(event.currentTarget).get("address")).trim());
    }}>
      <h2>Итого {rubles(total)}</h2>
      <label>Адрес доставки<input name="address" placeholder="Город, улица, дом, квартира" autoComplete="street-address" required maxLength={500} pattern=".*\S.*" /></label>
      <button className="button button-blue" disabled={busy || items.some(item => item.inventory < item.quantity)}>Оформить заказ</button>
    </form>}
    {!!orders.length && <h2>Мои заказы</h2>}
    {orders.map(order => <section className="order-row" key={order.id}>
      <h3>Заказ № {order.id.slice(0, 8)} · {rubles(order.total)}</h3>
      <p>{order.address}</p>
      <p>{order.lines.map(line => `${line.name || "Товар"} · размер ${line.size} × ${line.quantity}`).join(" · ")}</p>
      {order.status === "pending" ? <>
        <p>Ожидает оплаты · Тестовая оплата без списания денег</p>
        <div className="form-actions">
          {localStorage.getItem(paymentKey(order.id)) && <button className="button button-blue" disabled={busy} onClick={() => finish(order.id, true)}>Оплатить</button>}
          <button className="button button-outline" disabled={busy} onClick={() => finish(order.id, false)}>Отклонить оплату и отменить</button>
        </div>
      </> : <strong>{order.status === "paid" ? "Оплачен" : "Отменён"}</strong>}
    </section>)}
  </div>;
}
