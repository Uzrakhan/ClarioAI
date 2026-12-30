import { AppShell } from "@/components/app-shell";
import { PatientDetail } from "@/components/patient-detail";

export default async function PatientDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AppShell><PatientDetail id={id} /></AppShell>;
}
