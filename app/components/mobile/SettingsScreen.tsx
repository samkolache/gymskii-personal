import { AccountActions } from "@/app/components/shared/AccountActions"
import { ProfileFormFields } from "@/app/components/shared/ProfileFormFields"
import type { ProfileForm } from "@/lib/profile"

type SettingsScreenProps = {
  profile: ProfileForm
  readOnly?: boolean
}

export function SettingsScreen({ profile, readOnly }: SettingsScreenProps) {
  return (
    <div className="px-4 py-5">
      <div className="mb-4">
        <h1>Settings</h1>
        <span className="text-caption text-muted-foreground">Your profile</span>
      </div>

      <ProfileFormFields
        profile={profile}
        className="rounded-xl border border-border bg-card p-4 shadow-elev-1"
      />
      <AccountActions readOnly={readOnly} />
    </div>
  )
}
