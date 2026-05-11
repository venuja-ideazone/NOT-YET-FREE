import postgres from "postgres"

const PROJECT_REF = "edlzfeujppoobvmilwsr"
const PASSWORD = "Venuja@3355"

const REGIONS = [
  "aws-0-us-east-1",
  "aws-0-us-east-2",
  "aws-0-us-west-1",
  "aws-0-eu-west-1",
  "aws-0-eu-west-2",
  "aws-0-eu-central-1",
  "aws-0-ap-southeast-1",
  "aws-0-ap-southeast-2",
  "aws-0-ap-northeast-1",
  "aws-0-ap-south-1",
  "aws-0-sa-east-1",
  "aws-0-ca-central-1",
]

async function tryConnect(region) {
  const sql = postgres({
    host: `${region}.pooler.supabase.com`,
    port: 5432,
    database: "postgres",
    username: `postgres.${PROJECT_REF}`,
    password: PASSWORD,
    ssl: "require",
    connect_timeout: 5,
    max: 1,
  })
  try {
    await sql`SELECT 1`
    return sql
  } catch {
    await sql.end().catch(() => {})
    return null
  }
}

async function run() {
  console.log("Finding correct Supabase region...")

  let sql = null
  for (const region of REGIONS) {
    process.stdout.write(`  Trying ${region}... `)
    sql = await tryConnect(region)
    if (sql) { console.log("connected!"); break }
    else console.log("no")
  }

  if (!sql) {
    console.error("Could not connect to any region.")
    process.exit(1)
  }

  console.log("\nRunning migration...")

  await sql`
    create table if not exists public.internship_profiles (
      id           uuid primary key default gen_random_uuid(),
      user_id      uuid references auth.users(id) on delete cascade not null,
      company_name text not null,
      start_date   date not null,
      end_date     date not null,
      created_at   timestamptz default now(),
      unique(user_id)
    )
  `
  console.log("Table ready")

  await sql`alter table public.internship_profiles enable row level security`
  console.log("RLS enabled")

  const policies = [
    { name: "Users can view own profile",
      fn: () => sql`create policy "Users can view own profile" on public.internship_profiles for select using (auth.uid() = user_id)` },
    { name: "Users can insert own profile",
      fn: () => sql`create policy "Users can insert own profile" on public.internship_profiles for insert with check (auth.uid() = user_id)` },
    { name: "Users can update own profile",
      fn: () => sql`create policy "Users can update own profile" on public.internship_profiles for update using (auth.uid() = user_id)` },
  ]

  for (const { name, fn } of policies) {
    try {
      await fn()
      console.log(`Policy "${name}" created`)
    } catch (e) {
      if (e.code === "42710") console.log(`Policy "${name}" already exists`)
      else throw e
    }
  }

  await sql.end()
  console.log("\nDone!")
}

run().catch(err => { console.error("Failed:", err.message); process.exit(1) })
