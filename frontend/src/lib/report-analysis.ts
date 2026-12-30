import { authenticatedApiFetch } from "@/lib/api-client";

export type MedicalResult = {
  test_name: string;
  result_type: "numeric" | "qualitative" | "susceptibility" | "titre";
  value: string;
  unit: string | null;
  reference_range: string | null;
  flag: "low" | "normal" | "high" | "unknown";
  interpretation: string | null;
  source_text: string;
  page_number: number | null;
};

export type ExtractionResult = {
  page_count: number;
  extracted_text: string;
  results: MedicalResult[];
  total_results: number;
};

export async function analyzePdf(file: File, signal?: AbortSignal): Promise<ExtractionResult> {
  const form = new FormData();
  form.append("file", file);
  const response = await authenticatedApiFetch("/documents/extract", {
    method: "POST",
    body: form,
    signal,
  });
  if (!response.ok) {
    if (response.status === 401) throw new Error("Your session has expired. Please sign in again.");
    let detail = "";
    try {
      const body = await response.json();
      if (typeof body.detail === "string") detail = body.detail;
    } catch {
      // The server may return a non-JSON error.
    }
    throw new Error(detail || "Could not analyze the report. Please try again.");
  }
  return response.json() as Promise<ExtractionResult>;
}
