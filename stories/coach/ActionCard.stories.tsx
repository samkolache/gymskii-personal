import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { fn } from "storybook/test"
import { ActionCard } from "@/app/components/coach/ActionCard"
import {
  blockedDeleteAction,
  correctedSetAction,
  correctIdenticalSetAction,
  correctSetAction,
  deleteExerciseAction,
  deleteSessionAction,
  deleteWorkoutAction,
  doneAction,
  editAction,
  failedAction,
  loggedSessionAction,
  logSessionAction,
  longSessionAction,
  pendingAction,
} from "./mocks"

const meta = {
  title: "Coach/ActionCard",
  component: ActionCard,
  args: { onDecide: fn() },
  // About the width of the thread on a 375px phone.
  decorators: [(Story) => <div className="max-w-sm">{Story()}</div>],
} satisfies Meta<typeof ActionCard>

export default meta
type Story = StoryObj<typeof meta>

export const Pending: Story = { args: { action: pendingAction } }
export const Running: Story = { args: { action: { ...pendingAction, status: "running" } } }
export const Done: Story = { args: { action: doneAction } }
export const Cancelled: Story = { args: { action: { ...pendingAction, status: "cancelled" } } }
export const Failed: Story = { args: { action: failedAction } }

export const Saving: Story = {
  args: { action: pendingAction, message: "Saving…", disabled: true },
}
export const LongName: Story = {
  args: {
    action: {
      ...pendingAction,
      preview: {
        title: "Add an exercise",
        rows: [{ label: "Name", value: `Cable Fl${"y".repeat(72)}` }],
      },
    },
  },
}

export const Edit: Story = { args: { action: editAction } }
export const EditLongName: Story = {
  args: {
    action: {
      ...editAction,
      preview: {
        title: `Edit Cable Fl${"y".repeat(72)}`,
        rows: [
          {
            label: "Name",
            before: `Cable Fl${"y".repeat(72)}`,
            value: "Single Arm Low to High Cable Fly on the Adjustable Machine by the Window",
          },
        ],
      },
    },
  },
}
export const DeleteExercise: Story = { args: { action: deleteExerciseAction } }
export const DeleteBlocked: Story = { args: { action: blockedDeleteAction } }
export const DeleteWorkout: Story = { args: { action: deleteWorkoutAction } }

export const LogSession: Story = { args: { action: logSessionAction } }
export const LogSessionDone: Story = { args: { action: loggedSessionAction } }
export const LogSessionLong: Story = { args: { action: longSessionAction } }
export const DeleteSession: Story = { args: { action: deleteSessionAction } }

export const CorrectSet: Story = { args: { action: correctSetAction } }
export const CorrectSetDone: Story = { args: { action: correctedSetAction } }
export const CorrectSetIdentical: Story = { args: { action: correctIdenticalSetAction } }
