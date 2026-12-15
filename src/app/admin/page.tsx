import { Admin } from "@/components/admin";
export const metadata = {
  title: "Administration",
  robots: { index: false, follow: false },
};
export default function Page() {
  return (
    <main id="main" className="content-page" style={{ maxWidth: 1300 }}>
      <Admin />
    </main>
  );
}
