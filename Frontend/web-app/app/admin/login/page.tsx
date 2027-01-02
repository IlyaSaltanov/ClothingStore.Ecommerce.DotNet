import { redirect } from "next/navigation";
import { LoginForm } from "../../../components/admin-forms";
import { catalogCrumb, PageHeading } from "../../../components/shop";
import { adminToken, isAdminSession } from "../../../lib/admin-session";

export const metadata = { title: "Вход администратора" };

export default async function LoginPage() {
  if (await isAdminSession(await adminToken())) redirect("/admin");
  return (
    <div className="shell inner-page login-page">
      <PageHeading breadcrumbs={[catalogCrumb, { label: "Вход администратора" }]} title="Вход администратора" />
      <div className="login-panel">
        <LoginForm />
        <p>Войдите учётной записью администратора, заданной на сервере.</p>
      </div>
    </div>
  );
}
