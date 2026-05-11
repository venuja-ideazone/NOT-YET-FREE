"use client"

import { useState, useTransition } from "react"
import { CalendarIcon } from "lucide-react"
import { format, addWeeks, addMonths } from "date-fns"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { saveProfile } from "./actions"

const DURATION_UNITS = [
  { label: "weeks", value: "weeks" },
  { label: "months", value: "months" },
] as const

type DurationUnit = (typeof DURATION_UNITS)[number]["value"]

function toInputValue(date: Date | undefined): string {
  if (!date) return ""
  return format(date, "yyyy-MM-dd")
}

function DatePicker({
  label,
  name,
  value,
  onChange,
}: {
  label: string
  name: string
  value: Date | undefined
  onChange: (date: Date | undefined) => void
}) {
  const [open, setOpen] = useState(false)

  return (
    <div className="space-y-1.5">
      <label className="text-sm font-medium">{label}</label>
      {/* Hidden input carries the value for the server action */}
      <input type="hidden" name={name} value={toInputValue(value)} />
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="flex w-full items-center justify-between rounded-lg border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className={value ? "text-foreground" : "text-muted-foreground"}>
              {value ? format(value, "PPP") : "Pick a date"}
            </span>
            <CalendarIcon className="h-4 w-4 text-muted-foreground" />
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="single"
            selected={value}
            onSelect={(date) => {
              onChange(date)
              setOpen(false)
            }}
            initialFocus
          />
        </PopoverContent>
      </Popover>
    </div>
  )
}

export default function SetupForm() {
  const [startDate, setStartDate] = useState<Date | undefined>()
  const [endDate, setEndDate] = useState<Date | undefined>()
  const [endMode, setEndMode] = useState<"date" | "duration">("date")
  const [durationAmount, setDurationAmount] = useState("")
  const [durationUnit, setDurationUnit] = useState<DurationUnit>("weeks")
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  // Compute the effective end date depending on mode
  const computedEndDate: Date | undefined = (() => {
    if (endMode === "date") return endDate
    if (!startDate || !durationAmount) return undefined
    const n = parseInt(durationAmount, 10)
    if (isNaN(n) || n <= 0) return undefined
    return durationUnit === "weeks"
      ? addWeeks(startDate, n)
      : addMonths(startDate, n)
  })()

  function handleSubmit(formData: FormData) {
    setError(null)
    if (!startDate || !computedEndDate) {
      setError(
        endMode === "date"
          ? "Please select both start and end dates."
          : "Please select a start date and enter a valid duration."
      )
      return
    }
    // Inject computed end date into form data
    formData.set("end_date", format(computedEndDate, "yyyy-MM-dd"))
    startTransition(async () => {
      const result = await saveProfile(formData)
      if (result?.error) setError(result.error)
    })
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold tracking-tight">Set up your internship</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Enter your details to personalise your countdown
          </p>
        </div>

        <form action={handleSubmit} className="space-y-5">
          <div className="space-y-1.5">
            <label htmlFor="company_name" className="text-sm font-medium">
              Company name
            </label>
            <input
              id="company_name"
              name="company_name"
              type="text"
              required
              placeholder="e.g. Acme Corp"
              className="w-full rounded-lg border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          <DatePicker
            label="Start date"
            name="start_date"
            value={startDate}
            onChange={setStartDate}
          />

          {/* End date / Duration toggle */}
          <div className="space-y-3">
            <div className="flex items-center gap-1 rounded-lg border p-1">
              <button
                type="button"
                onClick={() => setEndMode("date")}
                className={`flex-1 rounded-md py-1.5 text-sm font-medium transition-colors ${
                  endMode === "date"
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                End date
              </button>
              <button
                type="button"
                onClick={() => setEndMode("duration")}
                className={`flex-1 rounded-md py-1.5 text-sm font-medium transition-colors ${
                  endMode === "duration"
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Duration
              </button>
            </div>

            {endMode === "date" ? (
              <DatePicker
                label="End date"
                name="end_date"
                value={endDate}
                onChange={setEndDate}
              />
            ) : (
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Duration</label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min="1"
                    placeholder="e.g. 6"
                    value={durationAmount}
                    onChange={(e) => setDurationAmount(e.target.value)}
                    className="w-24 rounded-lg border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  <select
                    aria-label="Duration unit"
                    value={durationUnit}
                    onChange={(e) => setDurationUnit(e.target.value as DurationUnit)}
                    className="flex-1 rounded-lg border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {DURATION_UNITS.map((u) => (
                      <option key={u.value} value={u.value}>
                        {u.label}
                      </option>
                    ))}
                  </select>
                </div>
                {computedEndDate && (
                  <p className="text-xs text-muted-foreground">
                    Ends on{" "}
                    <span className="font-medium text-foreground">
                      {format(computedEndDate, "PPP")}
                    </span>
                  </p>
                )}
                {/* Hidden field so the server action receives the value */}
                <input type="hidden" name="end_date" value={computedEndDate ? format(computedEndDate, "yyyy-MM-dd") : ""} />
              </div>
            )}
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <button
            type="submit"
            disabled={isPending}
            className="w-full rounded-lg bg-foreground px-4 py-2.5 text-sm font-medium text-background transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {isPending ? "Saving…" : "Start countdown"}
          </button>
        </form>
      </div>
    </div>
  )
}
