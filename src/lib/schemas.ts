import { z } from "zod";

export const preferredLanguageSchema = z.enum(["English", "Hindi", "Kannada", "Gujarati", "Other"]);
export const leadStatusSchema = z.enum([
  "New",
  "Contacted",
  "Qualified",
  "Viewing Booked",
  "Negotiation",
  "Closed Won",
  "Closed Lost",
  "Call Made",
  "Meeting Set",
  "Follow-up Required",
  "Hot",
  "Closed",
  "Lost",
]);

export const leadCreateSchema = z.object({
  name: z.string().min(2, "Name is required"),
  phone: z.string().min(7, "Valid phone is required"),
  email: z.string().email("Invalid email").optional(),
  preferred_language: preferredLanguageSchema,
  buyer_type: z.enum(["Investor", "End-User"]),
  property_focus: z.enum(["Inbound", "Outbound"]),
  budget_min_aed: z.number().nonnegative(),
  budget_max_aed: z.number().nonnegative(),
  preferred_areas: z.array(z.string()).optional(),
  status: leadStatusSchema.optional(),
  whatsapp_call_permission: z.enum(["none", "requested", "temporary", "permanent"]).optional(),
  source: z.string().optional(),
  matched_project_name: z.string().optional(),
  notes: z.string().optional(),
});

export const leadUpdateSchema = z
  .object({
    name: z.string().min(2).optional(),
    phone: z.string().min(7).optional(),
    email: z.string().email().nullable().optional(),
    preferred_language: preferredLanguageSchema.optional(),
    buyer_type: z.enum(["Investor", "End-User"]).optional(),
    property_focus: z.enum(["Inbound", "Outbound"]).optional(),
    budget_min_aed: z.number().nonnegative().optional(),
    budget_max_aed: z.number().nonnegative().optional(),
    preferred_areas: z.array(z.string()).optional(),
    status: leadStatusSchema.optional(),
    call_made: z.boolean().optional(),
    meeting_set: z.boolean().optional(),
    followup_required: z.boolean().optional(),
    next_followup_at: z.string().nullable().optional(),
    whatsapp_call_permission: z.enum(["none", "requested", "temporary", "permanent"]).optional(),
    lead_score: z.number().optional(),
    score_reason: z.string().optional(),
    source: z.string().optional(),
    matched_project_name: z.string().optional(),
    notes: z.string().optional(),
  })
  .partial();

export const activityCreateSchema = z.object({
  lead_id: z.string().min(1, "lead_id is required"),
  activity_type: z.enum([
    "Call Made",
    "WhatsApp Sent",
    "Meeting Set",
    "Follow-up Scheduled",
    "Site Visit",
    "Note",
    "Call",
    "WhatsApp",
    "Meeting",
    "Follow-up",
  ]),
  outcome: z.string().optional(),
  notes: z.string().optional(),
});

export const knowledgeBaseCategorySchema = z.enum([
  "pricing",
  "service",
  "faq",
  "case_study",
  "quote_rule",
]);

export const billingTypeSchema = z.enum(["one_time", "monthly", "usage", "variable", "custom"]);

export const knowledgeBaseCreateSchema = z.object({
  category: knowledgeBaseCategorySchema.default("pricing"),
  title: z.string().trim().min(2, "Title is required"),
  content: z.string().trim().min(1, "Content is required"),
  price_aed: z.number().nonnegative().nullable().optional(),
  billing_type: billingTypeSchema.nullable().optional(),
  typical_market_aed: z.string().trim().nullable().optional(),
  is_active: z.boolean().optional(),
  sort_order: z.number().int().optional(),
});

export const knowledgeBaseUpdateSchema = knowledgeBaseCreateSchema.partial();

export const commentConvertSchema = z.object({
  name: z.string().min(2, "Name is required"),
  phone: z.string().min(7, "Valid phone is required"),
  email: z.string().email().optional(),
  preferred_language: z.string().min(1),
  buyer_type: z.enum(["Investor", "End-User"]),
  property_focus: z.enum(["Inbound", "Outbound"]),
  budget_min_aed: z.number().nonnegative().default(0),
  budget_max_aed: z.number().nonnegative().default(0),
  preferred_areas: z.array(z.string()).optional(),
  source: z.string().optional(),
  matched_project_name: z.string().optional(),
  notes: z.string().optional(),
});
