import type { Metadata } from "next";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { MedicineExplorer } from "@/components/medicine-explorer";
import { PageHeading } from "@/components/ui";
import { getMedicineCount, getPopularIndianMedicines } from "@/lib/medicine-db";

export const metadata: Metadata = {
  title: "Indian Medicine Lookup - Salt, Uses & Side Effects | ClarioAI",
  description:
    "Search 11,400+ Indian medicines by brand name or salt composition. See verified uses, side effects, same-salt brands, and plain Hinglish explanations.",
};

export default function MedicinesPage() {
  const popular = getPopularIndianMedicines();
  const totalIndexed = getMedicineCount();

  return (
    <AppShell>
      <PageHeading
        eyebrow="Indian medicine database"
        title="Understand any medicine"
        description={`Search ${totalIndexed.toLocaleString("en-IN")} Indian medicines to check verified salt composition, general uses, side effects, and same-salt alternatives.`}
        action={
          <Link href="/upload" className="button button-primary">
            Scan prescription photo
          </Link>
        }
      />
      <MedicineExplorer initialPopular={popular} totalIndexed={totalIndexed} />
    </AppShell>
  );
}
