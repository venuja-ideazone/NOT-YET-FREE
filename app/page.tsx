"use client"

import { useState, useEffect, useMemo } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"

const INTERNSHIP_START = new Date(2026, 2, 4) // March 4, 2026
const INTERNSHIP_END = new Date(2026, 8, 4) // September 4, 2026
const HOURS_PER_DAY = 9 // 8am - 5pm

const QUOTES = [
  "Every expert was once a beginner.",
  "Progress, not perfection.",
  "Small steps lead to big changes.",
  "You&apos;re closer than you were yesterday.",
  "Keep going. You&apos;re doing great.",
  "The best time to start was yesterday. The next best is now.",
]

const MOODS = [
  { emoji: "😫", label: "Exhausted" },
  { emoji: "😐", label: "Neutral" },
  { emoji: "🙂", label: "Good" },
  { emoji: "🔥", label: "On Fire" },
]

function isWeekday(date: Date): boolean {
  const day = date.getDay()
  return day !== 0 && day !== 6
}

function isWithinInternship(date: Date): boolean {
  const dateOnly = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const startOnly = new Date(INTERNSHIP_START.getFullYear(), INTERNSHIP_START.getMonth(), INTERNSHIP_START.getDate())
  const endOnly = new Date(INTERNSHIP_END.getFullYear(), INTERNSHIP_END.getMonth(), INTERNSHIP_END.getDate())
  return dateOnly >= startOnly && dateOnly <= endOnly
}

function countWorkdays(start: Date, end: Date): number {
  let count = 0
  const current = new Date(start)
  while (current <= end) {
    if (isWeekday(current)) {
      count++
    }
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
  
  // Add empty slots for days before the first of the month
  for (let i = 0; i < firstDay; i++) {
    paddedDays.push(null)
  }
  
  return [...paddedDays, ...days]
}

export default function InternshipCountdown() {
  const [today, setToday] = useState(new Date())
  const [currentMonth, setCurrentMonth] = useState(new Date())
  const [selectedMood, setSelectedMood] = useState<number | null>(null)
  const [quote, setQuote] = useState("")

  useEffect(() => {
    // Set today's date
    setToday(new Date())
    // Start viewing the current month
    setCurrentMonth(new Date())
    // Random quote on load
    setQuote(QUOTES[Math.floor(Math.random() * QUOTES.length)])
  }, [])

  const stats = useMemo(() => {
    const todayOnly = new Date(today.getFullYear(), today.getMonth(), today.getDate())
    const endOnly = new Date(INTERNSHIP_END.getFullYear(), INTERNSHIP_END.getMonth(), INTERNSHIP_END.getDate())
    
    // Calendar days remaining
    const calendarDaysRemaining = Math.max(0, Math.ceil((endOnly.getTime() - todayOnly.getTime()) / (1000 * 60 * 60 * 24)))
    
    // Total workdays in internship
    const totalWorkdays = countWorkdays(INTERNSHIP_START, INTERNSHIP_END)
    
    // Workdays done (from start to yesterday)
    const yesterday = new Date(todayOnly)
    yesterday.setDate(yesterday.getDate() - 1)
    const workdaysDone = yesterday >= INTERNSHIP_START 
      ? countWorkdays(INTERNSHIP_START, yesterday < todayOnly ? yesterday : INTERNSHIP_START) 
      : 0
    
    // Calculate properly
    let actualWorkdaysDone = 0
    if (todayOnly > INTERNSHIP_START) {
      const countEnd = todayOnly <= INTERNSHIP_END ? yesterday : INTERNSHIP_END
      if (countEnd >= INTERNSHIP_START) {
        actualWorkdaysDone = countWorkdays(INTERNSHIP_START, countEnd)
      }
    }
    
    // Percentage complete
    const percentComplete = Math.min(100, Math.round((actualWorkdaysDone / totalWorkdays) * 100))
    
    // Weeks remaining
    const weeksRemaining = Math.ceil(calendarDaysRemaining / 7)
    
    // Hours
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
  }, [today])

  const calendarDays = useMemo(() => {
    return getCalendarDays(currentMonth.getFullYear(), currentMonth.getMonth())
  }, [currentMonth])

  const navigateMonth = (direction: number) => {
    setCurrentMonth(prev => {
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
    const isInternship = isWithinInternship(date)
    const isPast = dateOnly < todayOnly
    
    let classes = "aspect-square flex items-center justify-center text-xs rounded-sm transition-colors "
    
    if (!isInternship) {
      // Outside internship range
      classes += "text-muted-foreground/30 cursor-default"
    } else if (!isWorkday) {
      // Weekend during internship
      classes += "text-muted-foreground/50 cursor-default"
    } else if (isToday) {
      // Today
      classes += "ring-2 ring-foreground bg-secondary text-foreground font-medium"
    } else if (isPast) {
      // Past workday (completed)
      classes += "bg-foreground text-background font-medium"
    } else {
      // Future workday
      classes += "bg-secondary text-foreground"
    }
    
    return classes
  }

  const monthName = currentMonth.toLocaleString("default", { month: "long", year: "numeric" })

  return (
    <main className="min-h-screen bg-background text-foreground p-4 flex justify-center">
      <div className="w-full max-w-[420px] space-y-6">
        {/* Header */}
        <header className="text-center pt-4">
          <h1 className="text-xl font-semibold tracking-tight">Internship Countdown</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {INTERNSHIP_START.toLocaleDateString("en-US", { month: "short", day: "numeric" })} — {INTERNSHIP_END.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
          </p>
        </header>

        {/* Progress Bar */}
        <section className="space-y-2">
          <Progress value={stats.percentComplete} className="h-3 bg-secondary" />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Mar 4</span>
            <span className="font-medium text-foreground">{stats.percentComplete}%</span>
            <span>Sep 4</span>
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
            <Button 
              variant="ghost" 
              size="icon" 
              className="h-8 w-8"
              onClick={() => navigateMonth(-1)}
            >
              <ChevronLeft className="h-4 w-4" />
              <span className="sr-only">Previous month</span>
            </Button>
            <span className="text-sm font-medium">{monthName}</span>
            <Button 
              variant="ghost" 
              size="icon" 
              className="h-8 w-8"
              onClick={() => navigateMonth(1)}
            >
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
                  selectedMood === i 
                    ? "bg-foreground scale-110" 
                    : "bg-secondary hover:bg-secondary/80"
                }`}
                aria-label={mood.label}
              >
                {mood.emoji}
              </button>
            ))}
          </div>
        </section>

        {/* Quote */}
        <section className="text-center py-4">
          <p className="text-sm text-muted-foreground italic" dangerouslySetInnerHTML={{ __html: `"${quote}"` }} />
        </section>
      </div>
    </main>
  )
}

function StatCard({ 
  label, 
  value, 
  className = "" 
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
