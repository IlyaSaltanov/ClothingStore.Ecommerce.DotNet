import { redirect } from "next/navigation";
import { LoginForm } from "../../../components/admin-forms";
import { catalogCrumb, PageHeading } from "../../../components/shop";
import { adminToken } from "../../../lib/admin-session";
import { authenticated } from "../../../lib/mock-store";

export const metadata = { title: "Вход администратора" };

export default async function LoginPage() {
  if (authenticated(await adminToken())) redirect("/admin");
  return (
    <div className="shell inner-page login-page">
      <PageHeading breadcrumbs={[catalogCrumb, { label: "Вход администратора" }]} title="Вход администратора" />
      <div className="login-panel">
        <LoginForm />
        <p>Для демо используйте <strong>admin@store.local</strong> и пароль <strong>secret</strong>.</p>
      </div>
    </div>
  );
}
