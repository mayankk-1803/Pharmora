import { useCopy } from "@/i18n/copy";
import { CurtainLink as Link } from "@/app/transitions";
export default function Missing() {
  const ui = useCopy();

  return (
    <main className="mx-auto max-w-xl p-8 my-24">
      <h1 className="text-3xl font-bold">
        {ui("Pharmacy website unavailable")}
      </h1>
      <p className="my-5">{ui("Check the address or try again later.")}</p>
      <Link className="underline" href="/">
        {ui("Return to Pharmora")}
      </Link>
    </main>
  );
}
