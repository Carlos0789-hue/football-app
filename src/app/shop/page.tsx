import { Suspense } from "react";
import { GemShop } from "@/components/gems/GemShop";
import { Header } from "@/components/Header";

export const metadata = { title: "Gem shop" };

export default function ShopPage() {
  return (
    <>
      <Header title={<h1 className="text-title font-semibold">Gem shop</h1>} />
      <Suspense fallback={<div className="h-60" />}>
        <GemShop />
      </Suspense>
    </>
  );
}
