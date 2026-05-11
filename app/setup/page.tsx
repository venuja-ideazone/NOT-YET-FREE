import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import SetupForm from "./setup-form"

export default async function SetupPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect("/login")

  // Already set up — skip to app
  const { data: profile } = await supabase
    .from("internship_profiles")
    .select("id")
    .eq("user_id", user.id)
    .single()

  if (profile) redirect("/")

  return <SetupForm />
}
