import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { StatTiles } from "@/components/registry-ui/StatTiles"
import { statTiles } from "./mocks"

const meta = {
  title: "Coach cards/Stat tiles",
  component: StatTiles,
  args: statTiles,
  decorators: [(Story) => <div className="max-w-md">{Story()}</div>],
} satisfies Meta<typeof StatTiles>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
