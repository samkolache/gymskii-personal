import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { SessionCompare } from "@/components/registry-ui/SessionCompare"
import { sessionCompare } from "./mocks"

const meta = {
  title: "Coach cards/Session compare",
  component: SessionCompare,
  args: sessionCompare,
  decorators: [(Story) => <div className="max-w-md">{Story()}</div>],
} satisfies Meta<typeof SessionCompare>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
