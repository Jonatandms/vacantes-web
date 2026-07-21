export interface CentroDatasetEntry {
  lat: number;
  lng: number;
  nombreCentro?: string;
  approximate: boolean;
}

let datasetPromise: Promise<Map<string, CentroDatasetEntry>> | null = null;

async function fetchDataset(): Promise<Map<string, CentroDatasetEntry>> {
  try {
    const res = await fetch('/data/centros.json');
    if (!res.ok) return new Map();
    const json = (await res.json()) as Record<string, CentroDatasetEntry>;
    return new Map(Object.entries(json));
  } catch {
    return new Map();
  }
}

/** Fetch único, memoizado en el módulo — todas las llamadas concurrentes comparten la misma promesa. */
export function loadCentrosDataset(): Promise<Map<string, CentroDatasetEntry>> {
  datasetPromise ??= fetchDataset();
  return datasetPromise;
}

export async function getCentroFromDataset(codigoCentro: string): Promise<CentroDatasetEntry | null> {
  const dataset = await loadCentrosDataset();
  return dataset.get(codigoCentro) ?? null;
}
