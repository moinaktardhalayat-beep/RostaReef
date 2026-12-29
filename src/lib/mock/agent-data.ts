import { AgentMessage, AdCampaignPlan } from "@/types";

export const mockAgentMessages: AgentMessage[] = [
  { id: "msg-1", lead_id: "lead-1", channel: "whatsapp", direction: "inbound", language: "Gujarati", transcript: "Kem chho bhai! Business Bay ma 2 bedroom nu payment plan moklo na please. 70/30 chhe ke 1%?", summary: "Inquired in Gujarati for Business Bay 2BHK with payment plan comparison.", recording_url: null, created_at: "2026-12-19T08:30:00Z" },
  { id: "msg-2", lead_id: "lead-2", channel: "voice_call", direction: "inbound", language: "Kannada", transcript: "Namaskara, Bengaluru inda matadidini. Dubai Hills alli 2BHK family living ge options nodthidivi. Handover 2026 bekittu.", summary: "Sarvam AI Voice screened in Kannada. Family relocation buyer looking for 2026 handover near top schools.", recording_url: "https://audio.sarvam.ai/recordings/sample-call-kannada-01.mp3", created_at: "2026-12-18T16:15:00Z" },
  { id: "msg-3", lead_id: "lead-3", channel: "whatsapp", direction: "outbound", language: "Hindi", transcript: "Namaste Vikram ji, RostaReef Enterprise Plan ka 2BHK brochure aur 90/10 milestone schedule attach kiya hai. onboarding steps bhi included hain.", summary: "Sent brochure and payment schedule for Creek Waters in Hindi with Premium plan guide.", recording_url: null, created_at: "2026-12-18T12:00:00Z" },
];

export const mockAdCampaignPlans: AdCampaignPlan[] = [
  {
    id: "plan-1",
    target_community: "Pune & JVC",
    budget_aed: 5000,
    objective: "High Yield NRI Lead Generation",
    brief_json: {
      target_languages: ["Hindi", "English", "Gujarati"],
      hook_angle: "8.9% Gross Yield in Pune before Airport completion",
      target_audiences: ["Indian Tech Founders", "Surat & Mumbai Business Families", "GCC Expats"],
      suggested_headlines: ["Earn 8.9% Tax-Free Rental Yield in Pune", "Surat & Mumbai Investors: 1% Monthly Plan in Dubai"],
      call_to_action: "Download 2026 ROI & Payment Plan Guide",
    },
    status: "ready",
    created_at: "2026-12-18T10:00:00Z",
  },
  {
    id: "plan-2",
    target_community: "Business Bay Waterfront",
    budget_aed: 7500,
    objective: "Ultra Premium AI Automation Acquisition",
    brief_json: {
      target_languages: ["English", "Hindi"],
      hook_angle: "Direct Canal Views with 70/30 Flexible Developer Terms",
      target_audiences: ["High Net Worth NRIs in UK & Singapore", "DIFC & Downtown Professionals"],
      suggested_headlines: ["Own a Canal-front Icon in Business Bay", "Zero Tax Luxury Living: 2 & 3 Beds from AED 3.4M"],
      call_to_action: "Book Private Video Walkthrough",
    },
    status: "draft",
    created_at: "2026-12-19T06:00:00Z",
  },
];