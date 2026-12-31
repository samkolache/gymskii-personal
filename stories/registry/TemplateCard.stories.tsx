import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { TemplateCard } from "@/components/registry-ui/TemplateCard"
import { templateCard } from "./mocks"

const meta = {
  title: "Coach cards/Template card",
  component: TemplateCard,
  args: templateCard,
  decorators: [(Story) => <div className="max-w-md">{Story()}</div>],
} satisfies Meta<typeof TemplateCard>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
