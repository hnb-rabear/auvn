import { vnStamp } from "./freshness";

// Baked in at build time by CI (see .github/workflows/update-and-deploy.yml).
// Unset locally ("dev") since `npm run dev`/`next build` outside CI never sets these.
export const BUILD_SHA = process.env.NEXT_PUBLIC_BUILD_SHA ?? null;
export const BUILD_TIME = process.env.NEXT_PUBLIC_BUILD_TIME ?? null;

export function formatBuildInfo(): string {
  if (!BUILD_SHA) return "bản dev";
  // Giờ VN cố định: chuỗi này nằm trong HTML dựng ở runner (UTC), in theo múi giờ máy thì
  // trình duyệt ở VN ra chuỗi khác và React phải vẽ lại cả trang (lỗi #418).
  return BUILD_TIME ? `build ${BUILD_SHA} · ${vnStamp(BUILD_TIME)}` : `build ${BUILD_SHA}`;
}
