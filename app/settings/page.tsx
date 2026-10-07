import { SettingsScreen } from "@/app/components/mobile/SettingsScreen"
import { getViewer } from "@/lib/auth"
import { getProfile, toProfileForm } from "@/lib/profile"

// A Server Component so the save revalidates straight back into it: the action
// calls revalidatePath, and the re-rendered form ships in the same response as
// the action's result.
export default async function SettingsPage() {
  const [profile, viewer] = await Promise.all([getProfile(), getViewer()])

  if (!profile) {
    return (
      <div className="px-4 py-5">
        <h1>Settings</h1>
        <p className="mt-4 rounded-xl border border-border bg-card px-3.5 py-3 text-caption text-muted-foreground">
          No profile found for this account.
        </p>
      </div>
    )
  }

  return <SettingsScreen profile={toProfileForm(profile)} readOnly={viewer?.kind === "demo"} />
}
