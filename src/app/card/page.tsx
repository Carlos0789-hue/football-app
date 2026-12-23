import { CardScreen } from "@/components/card/CardScreen";
import { Header } from "@/components/Header";

export const metadata = { title: "Your card" };

export default function CardPage() {
  return (
    <>
      <Header title={<h1 className="text-title font-semibold">Your card</h1>} />
      <div className="mx-auto max-w-[560px] px-5 pb-8">
        <CardScreen />
      </div>
    </>
  );
}
