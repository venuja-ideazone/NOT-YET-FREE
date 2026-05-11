"use server"

import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"

export async function saveProfile(formData: FormData): Promise<{ error: string } | void> {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect("/login")

  const companyName = (formData.get("company_name") as string)?.trim()
  const startDate = formData.get("start_date") as string
  const endDate = formData.get("end_date") as string

  if (!companyName || !startDate || !endDate) {
    return { error: "All fields are required." }
  }

  if (new Date(endDate) <= new Date(startDate)) {
    return { error: "End date must be after start date." }
  }

  const { error } = await supabase.from("internship_profiles").insert({
    user_id: user.id,
    company_name: companyName,
    start_date: startDate,
    end_date: endDate,
  })

  if (error) {
    console.error("[saveProfile] Supabase error:", error)
    return { error: "Failed to save. Please try again." }
  }

  redirect("/")
}
