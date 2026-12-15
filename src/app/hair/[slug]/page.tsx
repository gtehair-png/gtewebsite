import { notFound } from "next/navigation";
import { catalogue } from "@/lib/data";
import { Storefront } from "@/components/storefront";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { products } = await catalogue();
  const p = products.find((p) => p.slug === slug);
  return {
    title: p?.name || "Hair",
    alternates: { canonical: `/hair/${slug}` },
  };
}
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const data = await catalogue();
  const { slug } = await params;
  const p = data.products.find((p) => p.slug === slug);
  if (!p) notFound();
  return <Storefront {...data} initialProduct={p} />;
}
