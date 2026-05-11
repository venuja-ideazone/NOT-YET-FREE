import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import InternshipCountdown from "@/components/internship-countdown"

export default async function Home() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect("/login")

  const { data: profile } = await supabase
    .from("internship_profiles")
    .select("company_name, start_date, end_date")
    .eq("user_id", user.id)
    .single()

  if (!profile) redirect("/setup")

  return <InternshipCountdown profile={profile} />
}
