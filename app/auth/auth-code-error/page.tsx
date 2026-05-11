export default function AuthCodeErrorPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 text-center">
      <h1 className="text-2xl font-bold">Authentication Error</h1>
      <p className="text-muted-foreground">
        Something went wrong during sign-in. Please try again.
      </p>
      <a href="/login" className="text-primary underline underline-offset-4">
        Back to login
      </a>
    </div>
  )
}
