export const webAppUrl =
  process.env.NEXT_PUBLIC_WEB_APP_URL?.trim() ||
  process.env.WEB_APP_URL?.trim() ||
  "http://localhost:3001";
