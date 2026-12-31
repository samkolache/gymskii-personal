import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { ProfileCard } from "@/components/registry-ui/ProfileCard"
import { profileCard } from "./mocks"

const meta = {
  title: "Coach cards/Profile card",
  component: ProfileCard,
  args: profileCard,
  decorators: [(Story) => <div className="max-w-md">{Story()}</div>],
} satisfies Meta<typeof ProfileCard>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
