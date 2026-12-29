export interface SarvamClient {
  screenLead: (text: string) => Promise<{ data: unknown; error: Error | null }>;
}

const SARVAM_API_KEY = process.env.SARVAM_API_KEY;

export function getSarvamClient(): SarvamClient | null {
  if (!SARVAM_API_KEY) {
    return null;
  }
  return {
    screenLead: async (text: string) => ({ data: { text }, error: null }),
  };
}

export const sarvam: SarvamClient | null = getSarvamClient();
