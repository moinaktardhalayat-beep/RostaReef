import { redirect } from "next/navigation";

/** Intelligence now lives under Knowledge Base. */
export default function IntelligencePage() {
  redirect("/knowledge-base");
}
