import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { PrTable } from "@/components/registry-ui/PrTable"
import { prTable } from "./mocks"

const meta = {
  title: "Coach cards/PR table",
  component: PrTable,
  args: prTable,
  decorators: [(Story) => <div className="max-w-md">{Story()}</div>],
} satisfies Meta<typeof PrTable>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const SingleGroup: Story = {
  args: { muscleGroup: "Chest", groups: prTable.groups.slice(0, 1) },
}
