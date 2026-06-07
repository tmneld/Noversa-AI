import AsyncStorage from "@react-native-async-storage/async-storage";

export interface JobHistoryEntry {
  jobId: number;
  outputFileId: number | null;
}

type JobHistoryMap = Record<string, JobHistoryEntry>;

function storageKey(convId: number): string {
  return `noversa:job_history:${convId}`;
}

export async function loadJobHistory(convId: number): Promise<JobHistoryMap> {
  try {
    const raw = await AsyncStorage.getItem(storageKey(convId));
    if (!raw) return {};
    return JSON.parse(raw) as JobHistoryMap;
  } catch {
    return {};
  }
}

export async function saveJobHistoryEntry(
  convId: number,
  msgId: string,
  entry: JobHistoryEntry,
): Promise<void> {
  try {
    const existing = await loadJobHistory(convId);
    existing[msgId] = entry;
    await AsyncStorage.setItem(storageKey(convId), JSON.stringify(existing));
  } catch {
    // non-critical — silent failure
  }
}
