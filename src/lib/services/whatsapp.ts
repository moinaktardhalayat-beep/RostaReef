export interface WhatsAppClient {
  sendMessage: (to: string, body: string) => Promise<{ data: unknown; error: Error | null }>;
}

const WHATSAPP_CLOUD_TOKEN = process.env.WHATSAPP_CLOUD_TOKEN;
const WHATSAPP_PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_NUMBER_ID;

export function getWhatsAppClient(): WhatsAppClient | null {
  if (!WHATSAPP_CLOUD_TOKEN || !WHATSAPP_PHONE_NUMBER_ID) {
    return null;
  }
  return {
    sendMessage: async (to: string, body: string) => ({ data: { to, body }, error: null }),
  };
}

export const whatsapp: WhatsAppClient | null = getWhatsAppClient();
