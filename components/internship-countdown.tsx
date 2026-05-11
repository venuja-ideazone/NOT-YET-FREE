"use client"

import { useState, useEffect, useMemo, useRef } from "react"
import { ChevronLeft, ChevronRight, Plus, Trash2, Download, ExternalLink } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Input } from "@/components/ui/input"
import { signOut } from "@/app/auth/actions"

const HOURS_PER_DAY = 9

const QUOTES = [
  "Every expert was once a beginner.",
  "Progress, not perfection.",
  "Small steps lead to big changes.",
  "You're closer than you were yesterday.",
  "Keep going. You're doing great.",
  "The best time to start was yesterday. The next best is now.",
]

const MOODS = [
  { emoji: "😫", label: "Exhausted" },
  { emoji: "😐", label: "Neutral" },
  { emoji: "🙂", label: "Good" },
  { emoji: "🔥", label: "On Fire" },
]

// Parse YYYY-MM-DD as local date to avoid UTC midnight off-by-one errors
function parseLocalDate(dateStr: string): Date {
  const [year, month, day] = dateStr.split("-").map(Number)
  return new Date(year, month - 1, day)
}

function isWeekday(date: Date): boolean {
  const day = date.getDay()
  return day !== 0 && day !== 6
}

function isWithinInternship(date: Date, start: Date, end: Date): boolean {
  const dateOnly = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const startOnly = new Date(start.getFullYear(), start.getMonth(), start.getDate())
  const endOnly = new Date(end.getFullYear(), end.getMonth(), end.getDate())
  return dateOnly >= startOnly && dateOnly <= endOnly
}

function countWorkdays(start: Date, end: Date): number {
  let count = 0
  const current = new Date(start)
  while (current <= end) {
    if (isWeekday(current)) count++
    current.setDate(current.getDate() + 1)
  }
  return count
}

function isSameDay(date1: Date, date2: Date): boolean {
  return (
    date1.getFullYear() === date2.getFullYear() &&
    date1.getMonth() === date2.getMonth() &&
    date1.getDate() === date2.getDate()
  )
}

function getDaysInMonth(year: number, month: number): Date[] {
  const days: Date[] = []
  const date = new Date(year, month, 1)
  while (date.getMonth() === month) {
    days.push(new Date(date))
    date.setDate(date.getDate() + 1)
  }
  return days
}

function getCalendarDays(year: number, month: number): (Date | null)[] {
  const days = getDaysInMonth(year, month)
  const firstDay = days[0].getDay()
  const paddedDays: (Date | null)[] = []
  for (let i = 0; i < firstDay; i++) paddedDays.push(null)
  return [...paddedDays, ...days]
}

function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`
}

function escapeCsvField(value: string): string {
  if (value.includes(",") || value.includes('"') || value.includes("\n")) {
    return `"${value.replace(/"/g, '""')}"`
  }
  return value
}

interface Task {
  id: string
  text: string
  completed: boolean
}

interface PullRequest {
  id: string
  title: string
  url: string
  status: "Open" | "Merged" | "Closed"
}

interface MonthData {
  tasks: Task[]
  prs: PullRequest[]
  commits: string
}

interface Profile {
  company_name: string
  start_date: string // YYYY-MM-DD
  end_date: string   // YYYY-MM-DD
}

export default function InternshipCountdown({ profile }: { profile: Profile }) {
  const internshipStart = useMemo(() => parseLocalDate(profile.start_date), [profile.start_date])
  const internshipEnd = useMemo(() => parseLocalDate(profile.end_date), [profile.end_date])

  const [today, setToday] = useState(new Date())
  const [currentMonth, setCurrentMonth] = useState(new Date())
  const [selectedMood, setSelectedMood] = useState<number | null>(null)
  const [quote, setQuote] = useState("")

  // All monthly work data keyed by "YYYY-MM"
  const [monthlyData, setMonthlyData] = useState<Record<string, MonthData>>({})

  // Form inputs (transient, not persisted per-month)
  const [newTaskText, setNewTaskText] = useState("")
  const [prTitle, setPrTitle] = useState("")
  const [prUrl, setPrUrl] = useState("")
  const [prStatus, setPrStatus] = useState<PullRequest["status"]>("Open")
  const [prUrlError, setPrUrlError] = useState(false)

  useEffect(() => {
    setToday(new Date())
    setCurrentMonth(new Date())
    setQuote(QUOTES[Math.floor(Math.random() * QUOTES.length)])
  }, [])

  // Load all months' data from localStorage on mount
  useEffect(() => {
    const data: Record<string, MonthData> = {}
    const cursor = new Date(internshipStart.getFullYear(), internshipStart.getMonth(), 1)
    const endMonth = new Date(internshipEnd.getFullYear(), internshipEnd.getMonth(), 1)
    while (cursor <= endMonth) {
      const key = monthKey(cursor)
      try {
        const t = localStorage.getItem(`it_tasks_${key}`)
        const p = localStorage.getItem(`it_prs_${key}`)
        const c = localStorage.getItem(`it_commits_${key}`)
        data[key] = {
          tasks: t ? (JSON.parse(t) as Task[]) : [],
          prs: p ? (JSON.parse(p) as PullRequest[]) : [],
          commits: c ?? "",
        }
      } catch {
        data[key] = { tasks: [], prs: [], commits: "" }
      }
      cursor.setMonth(cursor.getMonth() + 1)
    }
    setMonthlyData(data)
  }, [internshipStart, internshipEnd])

  // Persist whenever monthlyData changes (after initial load the object is non-empty)
  useEffect(() => {
    for (const [key, data] of Object.entries(monthlyData)) {
      localStorage.setItem(`it_tasks_${key}`, JSON.stringify(data.tasks))
      localStorage.setItem(`it_prs_${key}`, JSON.stringify(data.prs))
      localStorage.setItem(`it_commits_${key}`, data.commits)
    }
  }, [monthlyData])

  // Ref used inside downloadCsv to avoid stale closure over monthlyData
  const monthlyDataRef = useRef(monthlyData)
  useEffect(() => {
    monthlyDataRef.current = monthlyData
  }, [monthlyData])

  // ── Derived current-month data ────────────────────────────────────────────
  const currentKey = monthKey(currentMonth)
  const emptyMonth: MonthData = { tasks: [], prs: [], commits: "" }
  const currentMonthData: MonthData = monthlyData[currentKey] ?? emptyMonth
  const { tasks, prs, commits } = currentMonthData

  const updateCurrentMonth = (updater: (prev: MonthData) => MonthData) => {
    setMonthlyData((prev) => ({
      ...prev,
      [currentKey]: updater(prev[currentKey] ?? emptyMonth),
    }))
  }

  // ── Task handlers ─────────────────────────────────────────────────────────
  const addTask = () => {
    const trimmed = newTaskText.trim()
    if (!trimmed) return
    updateCurrentMonth((prev) => ({
      ...prev,
      tasks: [...prev.tasks, { id: crypto.randomUUID(), text: trimmed, completed: false }],
    }))
    setNewTaskText("")
  }

  const toggleTask = (id: string) => {
    updateCurrentMonth((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t)),
    }))
  }

  const deleteTask = (id: string) => {
    updateCurrentMonth((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== id),
    }))
  }

  // ── PR handlers ───────────────────────────────────────────────────────────
  const addPr = () => {
    const trimmedTitle = prTitle.trim()
    if (!trimmedTitle) return
    const trimmedUrl = prUrl.trim()
    if (trimmedUrl && !/^https?:\/\//i.test(trimmedUrl)) {
      setPrUrlError(true)
      return
    }
    setPrUrlError(false)
    updateCurrentMonth((prev) => ({
      ...prev,
      prs: [
        ...prev.prs,
        { id: crypto.randomUUID(), title: trimmedTitle, url: trimmedUrl, status: prStatus },
      ],
    }))
    setPrTitle("")
    setPrUrl("")
    setPrStatus("Open")
  }

  const deletePr = (id: string) => {
    updateCurrentMonth((prev) => ({
      ...prev,
      prs: prev.prs.filter((p) => p.id !== id),
    }))
  }

  const setCommits = (value: string) => {
    updateCurrentMonth((prev) => ({ ...prev, commits: value }))
  }

  // ── CSV download ──────────────────────────────────────────────────────────
  const downloadCsv = () => {
    const data = monthlyDataRef.current
    const rows: string[] = [
      ["Month", "Type", "Title / Description", "Status", "URL", "Commits"].join(","),
    ]

    const cursor = new Date(internshipStart.getFullYear(), internshipStart.getMonth(), 1)
    const endMonth = new Date(internshipEnd.getFullYear(), internshipEnd.getMonth(), 1)

    while (cursor <= endMonth) {
      const key = monthKey(cursor)
      const label = cursor.toLocaleString("default", { month: "long", year: "numeric" })
      const month = data[key] ?? emptyMonth

      for (const task of month.tasks) {
        rows.push(
          [
            escapeCsvField(label),
            "Task",
            escapeCsvField(task.text),
            task.completed ? "Done" : "Pending",
            "",
            "",
          ].join(",")
        )
      }

      for (const pr of month.prs) {
        rows.push(
          [
            escapeCsvField(label),
            "PR",
            escapeCsvField(pr.title),
            pr.status,
            escapeCsvField(pr.url),
            "",
          ].join(",")
        )
      }

      if (month.commits) {
        rows.push(
          [
            escapeCsvField(label),
            "Commits",
            "Total commits",
            "",
            "",
            escapeCsvField(month.commits),
          ].join(",")
        )
      }

      cursor.setMonth(cursor.getMonth() + 1)
    }

    const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `${profile.company_name.replace(/\s+/g, "_")}_internship_work.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const stats = useMemo(() => {
    const todayOnly = new Date(today.getFullYear(), today.getMonth(), today.getDate())
    const endOnly = new Date(internshipEnd.getFullYear(), internshipEnd.getMonth(), internshipEnd.getDate())

    const calendarDaysRemaining = Math.max(
      0,
      Math.ceil((endOnly.getTime() - todayOnly.getTime()) / (1000 * 60 * 60 * 24))
    )

    const totalWorkdays = countWorkdays(internshipStart, internshipEnd)

    let actualWorkdaysDone = 0
    if (todayOnly > internshipStart) {
      const yesterday = new Date(todayOnly)
      yesterday.setDate(yesterday.getDate() - 1)
      const countEnd = todayOnly <= internshipEnd ? yesterday : internshipEnd
      if (countEnd >= internshipStart) {
        actualWorkdaysDone = countWorkdays(internshipStart, countEnd)
      }
    }

    const percentComplete = Math.min(100, Math.round((actualWorkdaysDone / totalWorkdays) * 100))
    const weeksRemaining = Math.ceil(calendarDaysRemaining / 7)
    const hoursLogged = actualWorkdaysDone * HOURS_PER_DAY
    const hoursRemaining = (totalWorkdays - actualWorkdaysDone) * HOURS_PER_DAY

    return {
      calendarDaysRemaining,
      percentComplete,
      weeksRemaining,
      workdaysDone: actualWorkdaysDone,
      hoursLogged,
      hoursRemaining,
      totalWorkdays,
    }
  }, [today, internshipStart, internshipEnd])

  const calendarDays = useMemo(
    () => getCalendarDays(currentMonth.getFullYear(), currentMonth.getMonth()),
    [currentMonth]
  )

  const navigateMonth = (direction: number) => {
    setCurrentMonth((prev) => {
      const newDate = new Date(prev)
      newDate.setMonth(newDate.getMonth() + direction)
      return newDate
    })
  }

  const getDayClasses = (date: Date | null): string => {
    if (!date) return "invisible"

    const todayOnly = new Date(today.getFullYear(), today.getMonth(), today.getDate())
    const dateOnly = new Date(date.getFullYear(), date.getMonth(), date.getDate())
    const isToday = isSameDay(date, today)
    const isWorkday = isWeekday(date)
    const isInternship = isWithinInternship(date, internshipStart, internshipEnd)
    const isPast = dateOnly < todayOnly

    let classes = "aspect-square flex items-center justify-center text-xs rounded-sm transition-colors "

    if (!isInternship) {
      classes += "text-muted-foreground/30 cursor-default"
    } else if (!isWorkday) {
      classes += "text-muted-foreground/50 cursor-default"
    } else if (isToday) {
      classes += "ring-2 ring-foreground bg-secondary text-foreground font-medium"
    } else if (isPast) {
      classes += "bg-foreground text-background font-medium"
    } else {
      classes += "bg-secondary text-foreground"
    }

    return classes
  }

  const monthName = currentMonth.toLocaleString("default", { month: "long", year: "numeric" })
  const startLabel = internshipStart.toLocaleDateString("en-US", { month: "short", day: "numeric" })
  const endLabel = internshipEnd.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })

  const tasksDone = tasks.filter((t) => t.completed).length

  const prStatusStyle = (status: PullRequest["status"]) => {
    if (status === "Merged") return "bg-purple-500/15 text-purple-400 border-purple-500/30"
    if (status === "Closed") return "bg-red-500/15 text-red-400 border-red-500/30"
    return "bg-green-500/15 text-green-400 border-green-500/30"
  }

  return (
    <main className="min-h-screen bg-background text-foreground p-4 flex justify-center">
      <div className="w-full max-w-[420px] space-y-6">
        {/* Header */}
        <header className="pt-4">
          <div className="flex items-center justify-between">
            <div className="w-16" />
            <h1 className="text-xl font-semibold tracking-tight">{profile.company_name}</h1>
            <form action={signOut}>
              <button
                type="submit"
                className="text-xs text-muted-foreground hover:text-foreground transition-colors w-16 text-right"
              >
                Sign out
              </button>
            </form>
          </div>
          <p className="text-sm text-muted-foreground mt-1 text-center">
            {startLabel} — {endLabel}
          </p>
        </header>

        {/* Progress Bar */}
        <section className="space-y-2">
          <Progress value={stats.percentComplete} className="h-3 bg-secondary" />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>{startLabel}</span>
            <span className="font-medium text-foreground">{stats.percentComplete}%</span>
            <span>{endLabel}</span>
          </div>
        </section>

        {/* Stats Grid */}
        <section className="grid grid-cols-2 gap-3">
          <StatCard label="Days Remaining" value={stats.calendarDaysRemaining} />
          <StatCard label="Weeks Remaining" value={stats.weeksRemaining} />
          <StatCard label="Workdays Done" value={stats.workdaysDone} />
          <StatCard label="Hours Logged" value={stats.hoursLogged.toLocaleString()} />
          <StatCard label="Hours Remaining" value={stats.hoursRemaining.toLocaleString()} className="col-span-2" />
        </section>

        {/* Calendar */}
        <section className="bg-card rounded-lg p-4">
          <div className="flex items-center justify-between mb-4">
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => navigateMonth(-1)}>
              <ChevronLeft className="h-4 w-4" />
              <span className="sr-only">Previous month</span>
            </Button>
            <span className="text-sm font-medium">{monthName}</span>
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => navigateMonth(1)}>
              <ChevronRight className="h-4 w-4" />
              <span className="sr-only">Next month</span>
            </Button>
          </div>

          <div className="grid grid-cols-7 gap-1 mb-2">
            {["S", "M", "T", "W", "T", "F", "S"].map((day, i) => (
              <div key={i} className="text-center text-xs text-muted-foreground font-medium py-1">
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {calendarDays.map((date, i) => (
              <div key={i} className={getDayClasses(date)}>
                {date?.getDate()}
              </div>
            ))}
          </div>
        </section>

        {/* Mood Tracker */}
        <section className="bg-card rounded-lg p-4">
          <h2 className="text-sm font-medium mb-3">{"How's today going?"}</h2>
          <div className="flex justify-between gap-2">
            {MOODS.map((mood, i) => (
              <button
                key={i}
                onClick={() => setSelectedMood(i)}
                className={`flex-1 py-3 rounded-lg text-2xl transition-all ${
                  selectedMood === i ? "bg-foreground scale-110" : "bg-secondary hover:bg-secondary/80"
                }`}
                aria-label={mood.label}
              >
                {mood.emoji}
              </button>
            ))}
          </div>
        </section>

        {/* Tasks */}
        <section className="bg-card rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium">Tasks</h2>
            {tasks.length > 0 && (
              <span className="text-xs text-muted-foreground font-medium">
                {tasksDone}/{tasks.length} done
              </span>
            )}
          </div>

          <div className="flex gap-2">
            <Input
              value={newTaskText}
              onChange={(e) => setNewTaskText(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addTask()}
              placeholder="Add a task…"
              className="h-8 text-sm"
            />
            <Button size="sm" onClick={addTask} className="h-8 px-3 shrink-0">
              <Plus className="h-3.5 w-3.5" />
            </Button>
          </div>

          {tasks.length > 0 && (
            <>
              <ul className="space-y-2">
                {tasks.map((task) => (
                  <li key={task.id} className="flex items-center gap-2 group">
                    <button
                      onClick={() => toggleTask(task.id)}
                      className={`shrink-0 h-4 w-4 rounded-sm border flex items-center justify-center transition-colors ${
                        task.completed
                          ? "bg-foreground border-foreground"
                          : "border-muted-foreground/40 hover:border-foreground"
                      }`}
                      aria-label={task.completed ? "Mark incomplete" : "Mark complete"}
                    >
                      {task.completed && (
                        <svg
                          className="h-2.5 w-2.5 text-background"
                          viewBox="0 0 10 10"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M1.5 5l2.5 2.5 4.5-4.5" />
                        </svg>
                      )}
                    </button>
                    <span
                      className={`flex-1 text-sm leading-none ${
                        task.completed ? "line-through text-muted-foreground" : ""
                      }`}
                    >
                      {task.text}
                    </span>
                    <button
                      onClick={() => deleteTask(task.id)}
                      className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-all"
                      aria-label="Delete task"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
              <Progress
                value={tasks.length ? (tasksDone / tasks.length) * 100 : 0}
                className="h-1"
              />
            </>
          )}
        </section>

        {/* PRs & Commits */}
        <section className="bg-card rounded-lg p-4 space-y-3">
          <h2 className="text-sm font-medium">PRs &amp; Commits</h2>

          {/* PR form */}
          <div className="space-y-2">
            <Input
              value={prTitle}
              onChange={(e) => setPrTitle(e.target.value)}
              placeholder="PR title"
              className="h-8 text-sm"
            />
            <div className="flex gap-2">
              <Input
                value={prUrl}
                onChange={(e) => {
                  setPrUrl(e.target.value)
                  setPrUrlError(false)
                }}
                placeholder="PR link (https://…)"
                className={`h-8 text-sm flex-1 ${prUrlError ? "border-destructive" : ""}`}
              />
              <select
                title="PR status"
                value={prStatus}
                onChange={(e) => setPrStatus(e.target.value as PullRequest["status"])}
                className="h-8 rounded-md border border-input bg-background px-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring shrink-0"
              >
                <option value="Open">Open</option>
                <option value="Merged">Merged</option>
                <option value="Closed">Closed</option>
              </select>
            </div>
            {prUrlError && (
              <p className="text-[11px] text-destructive">URL must start with https:// or http://</p>
            )}
            <Button size="sm" onClick={addPr} className="h-8 w-full text-xs">
              Add PR
            </Button>
          </div>

          {/* Commits today */}
          <div className="flex items-center gap-2 pt-1 border-t border-border">
            <label className="text-xs text-muted-foreground whitespace-nowrap">Commits today</label>
            <Input
              value={commits}
              onChange={(e) => setCommits(e.target.value.replace(/\D/g, ""))}
              placeholder="0"
              className="h-8 text-sm w-20 text-center ml-auto"
              inputMode="numeric"
            />
          </div>

          {/* PR list */}
          {prs.length > 0 && (
            <ul className="space-y-2 pt-1">
              {prs.map((pr) => (
                <li key={pr.id} className="flex items-center gap-2 group">
                  <span
                    className={`text-[10px] font-medium px-1.5 py-0.5 rounded border whitespace-nowrap shrink-0 ${prStatusStyle(pr.status)}`}
                  >
                    {pr.status}
                  </span>
                  {pr.url ? (
                    <a
                      href={pr.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 text-xs hover:underline truncate flex items-center gap-1 min-w-0"
                    >
                      <span className="truncate">{pr.title}</span>
                      <ExternalLink className="h-3 w-3 shrink-0 text-muted-foreground" />
                    </a>
                  ) : (
                    <span className="flex-1 text-xs truncate">{pr.title}</span>
                  )}
                  <button
                    onClick={() => deletePr(pr.id)}
                    className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-all shrink-0"
                    aria-label="Delete PR"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Quote */}
        <section className="text-center py-4">
          <p className="text-sm text-muted-foreground italic">&ldquo;{quote}&rdquo;</p>
        </section>

        {/* CSV Download */}
        <section className="pb-8">
          <Button
            variant="outline"
            size="sm"
            className="w-full text-xs gap-2"
            onClick={downloadCsv}
          >
            <Download className="h-3.5 w-3.5" />
            Download internship work as CSV
          </Button>
        </section>
      </div>
    </main>
  )
}

function StatCard({
  label,
  value,
  className = "",
}: {
  label: string
  value: string | number
  className?: string
}) {
  return (
    <div className={`bg-card rounded-lg p-4 ${className}`}>
      <p className="text-xs text-muted-foreground mb-1">{label}</p>
      <p className="text-2xl font-semibold tracking-tight">{value}</p>
    </div>
  )
}
