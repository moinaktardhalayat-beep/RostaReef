import { NextResponse } from "next/server";

const configured = (value: string | undefined): boolean => Boolean(value?.trim());

/**
 * GET /api/integrations/status
 * Returns booleans only — never secret values. Server-side trimmed checks so
 * whitespace-only secrets count as unconfigured.
 */
export async function GET() {
  const status = {
    SUPABASE_SERVICE_ROLE_KEY: configured(process.env.SUPABASE_SERVICE_ROLE_KEY),
    GEMINI_API_KEY: configured(process.env.OPENROUTER_API_KEY || process.env.GEMINI_API_KEY),
    SARVAM_API_KEY: configured(process.env.SARVAM_API_KEY),
    META_ACCESS_TOKEN: configured(process.env.META_ACCESS_TOKEN),
    META_AD_ACCOUNT_ID: configured(process.env.META_AD_ACCOUNT_ID),
    WHATSAPP_CLOUD_TOKEN: configured(process.env.WHATSAPP_CLOUD_TOKEN),
    WHATSAPP_PHONE_NUMBER_ID: configured(process.env.WHATSAPP_PHONE_NUMBER_ID),
    WHATSAPP: configured(process.env.WHATSAPP_CLOUD_TOKEN) && configured(process.env.WHATSAPP_PHONE_NUMBER_ID),
    GOOGLE_ADS: configured(process.env.GOOGLE_ADS_DEVELOPER_TOKEN || process.env.GOOGLE_ADS_CUSTOMER_ID),
  };

  return NextResponse.json({
    status,
    live: {
      SUPABASE_SERVICE_ROLE_KEY: status.SUPABASE_SERVICE_ROLE_KEY,
      GEMINI_API_KEY: status.GEMINI_API_KEY,
      SARVAM_API_KEY: status.SARVAM_API_KEY,
      META_ACCESS_TOKEN: status.META_ACCESS_TOKEN,
      WHATSAPP_CLOUD_TOKEN: status.WHATSAPP_CLOUD_TOKEN,
      WHATSAPP_PHONE_NUMBER_ID: status.WHATSAPP_PHONE_NUMBER_ID,
      WHATSAPP: status.WHATSAPP_CLOUD_TOKEN && status.WHATSAPP_PHONE_NUMBER_ID,
      Sarvam: status.SARVAM_API_KEY,
      GOOGLE_ADS: status.GOOGLE_ADS,
    },
  });
}
