"use client";
import { MapPin, Store, LockKeyhole } from "lucide-react";
import { Card } from "@pharmora/ui";
import { Private } from "../../private";
type Context = {
  name: string;
  location: string;
  adminCode: string;
  pharmacyType: string;
  onboardingStatus: string;
  slug: string;
  websiteStatus: string;
};
export default function Admin({ code }: { code: string }) {
  return (
    <Private<Context> path={"pharmacies/admin-context/" + code}>
      {(p) => (
        <Card className="overflow-hidden">
          <div className="p-6 sm:p-10 bg-linear-to-br from-[#10265c] to-blue-700 text-white">
            <Store size={32} />
            <p className="mt-6 text-blue-100">
              Welcome to pharmacy administration
            </p>
            <h1 className="mt-2 text-3xl font-bold">{p.name}</h1>
            <p className="flex items-start gap-2 mt-4">
              <MapPin className="shrink-0" size={18} />
              {p.location}
            </p>
          </div>
          <div className="p-6 sm:p-10">
            <dl className="grid gap-5 sm:grid-cols-3">
              {[
                ["Admin code", p.adminCode],
                ["Pharmacy type", p.pharmacyType],
                ["Onboarding", p.onboardingStatus],
              ].map(([title, value]) => (
                <div key={title}>
                  <dt className="text-secondary text-sm">{title}</dt>
                  <dd className="capitalize font-semibold mt-1">
                    {value.toLowerCase()}
                  </dd>
                </div>
              ))}
            </dl>
            <div className="rounded-2xl bg-muted p-5 mt-8">
              <strong className="flex items-center gap-2">
                <LockKeyhole size={17} />
                Website ·{" "}
                <span className="capitalize">
                  {p.websiteStatus.toLowerCase()}
                </span>
              </strong>
              <p className="mt-2">https://pharmora.in/{p.slug}</p>
              <p className="text-secondary mt-2 text-sm">
                Your website has not been published. This address is reserved
                for future use.
              </p>
            </div>
          </div>
        </Card>
      )}
    </Private>
  );
}
