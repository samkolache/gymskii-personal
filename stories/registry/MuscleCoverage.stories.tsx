import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { MuscleCoverage } from "@/components/registry-ui/MuscleCoverage"
import { muscleCoverage } from "./mocks"

const meta = {
  title: "Coach cards/Muscle coverage",
  component: MuscleCoverage,
  args: muscleCoverage,
  decorators: [(Story) => <div className="max-w-md">{Story()}</div>],
} satisfies Meta<typeof MuscleCoverage>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
