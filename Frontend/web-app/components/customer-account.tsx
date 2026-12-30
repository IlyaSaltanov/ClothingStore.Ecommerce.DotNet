"use client";

import { useState, type FormEvent } from "react";
import { customerAuth, CustomerAuthError } from "../lib/customer-auth";
import { useCustomerSession } from "./customer-session";
import { catalogCrumb, PageHeading } from "./shop";

export function CustomerAccount() {
  const { session, loading, sessionError, restoreSession, signIn, signOut } = useCustomerSession();
  const [registering, setRegistering] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const customer = session?.customer;
  const title = customer ? "Личный кабинет" : registering ? "Регистрация" : "Вход в магазин";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    setError("");
    setBusy(true);
    try {
      if (registering) {
        const name = String(form.get("name") ?? "").trim();
        await customerAuth("register", { email, password, name });
        setRegisteredEmail(email);
        setRegistering(false);
      } else {
        await signIn({ email, password });
        setRegisteredEmail("");
      }
    } catch (failure) {
      setError(failure instanceof CustomerAuthError ? failure.message : "Не удалось отправить форму. Попробуйте ещё раз.");
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    setError("");
    setBusy(true);
    try {
      await signOut();
    } catch {
      setError("Не удалось выйти из аккаунта. Попробуйте ещё раз.");
    } finally {
      setBusy(false);
    }
  }

  function changeMode() {
    setError("");
    setRegisteredEmail("");
    setRegistering(!registering);
  }

  return (
    <div className="shell inner-page login-page">
      <PageHeading breadcrumbs={[catalogCrumb, { label: title }]} title={title} />
      <div className="login-panel">
        {loading ? <span role="status">Проверяем сеанс…</span> : customer ? (
          <div className="account-form">
            <dl className="account-details">
              {customer.name && <div><dt>Имя</dt><dd>{customer.name}</dd></div>}
              <div><dt>Электронная почта</dt><dd>{customer.email}</dd></div>
            </dl>
            {error && <p className="form-message form-error" role="alert">{error}</p>}
            <button type="button" className="button button-outline" disabled={busy} onClick={logout}>
              {busy ? "Выходим…" : "Выйти"}
            </button>
          </div>
        ) : (
          <form key={String(registering)} className="account-form" onSubmit={submit}>
            {sessionError && (
              <div className="form-actions">
                <p className="form-message form-error" role="alert">{sessionError}</p>
                <button className="account-switch" type="button" disabled={busy} onClick={async () => {
                  setBusy(true);
                  try { await restoreSession(); } finally { setBusy(false); }
                }}>Повторить</button>
              </div>
            )}
            {registeredEmail && <p className="form-message" role="status">Аккаунт создан. Войдите с указанным паролем.</p>}
            {registering && <label>Имя <input name="name" autoComplete="name" maxLength={200} /></label>}
            <label>Электронная почта
              <input name="email" type="email" autoComplete="username" required maxLength={200} defaultValue={registeredEmail} />
            </label>
            <label>Пароль
              <input name="password" type="password" autoComplete={registering ? "new-password" : "current-password"}
                minLength={registering ? 8 : undefined} maxLength={128} required aria-describedby={registering ? "password-hint" : undefined} />
              {registering && <small id="password-hint">От 8 до 128 символов</small>}
            </label>
            {error && <p className="form-message form-error" role="alert">{error}</p>}
            <div className="form-actions">
              <button type="submit" className="button button-blue" disabled={busy}>
                {registering ? (busy ? "Регистрируем…" : "Зарегистрироваться") : (busy ? "Входим…" : "Войти")}
              </button>
              <button type="button" className="account-switch" disabled={busy} onClick={changeMode}>
                {registering ? "Уже есть аккаунт" : "Создать аккаунт"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
