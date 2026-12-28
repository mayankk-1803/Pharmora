import Link from "next/link";
export default function Missing() {
  return (
    <main className="mx-auto max-w-xl p-8 my-24">
      <h1 className="text-3xl font-bold">Pharmacy website unavailable</h1>
      <p className="my-5">Check the address or try again later.</p>
      <Link className="underline" href="/">
        Return to Pharmora
      </Link>
    </main>
  );
}
