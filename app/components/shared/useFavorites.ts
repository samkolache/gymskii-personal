"use client"

import { useOptimistic, useState, useTransition } from "react"
import { setExerciseFavorite } from "@/app/exercises/actions"
import type { ExerciseRow } from "@/app/components/mobile/ExerciseListCard"

// Favorites flip straight away and settle when the action's re-render of the
// route lands.
export function useFavorites(exercises: ExerciseRow[]) {
  const [rows, applyFavorite] = useOptimistic(
    exercises,
    (state, patch: { id: string; isFavorite: boolean }) =>
      state.map((r) => (r.id === patch.id ? { ...r, isFavorite: patch.isFavorite } : r)),
  )
  const [favoriteError, setFavoriteError] = useState<string | null>(null)
  const [, startFavorite] = useTransition()

  function toggleFavorite(row: ExerciseRow) {
    setFavoriteError(null)
    startFavorite(async () => {
      applyFavorite({ id: row.id, isFavorite: !row.isFavorite })
      try {
        const result = await setExerciseFavorite(row.id, !row.isFavorite)
        if (!result.ok) setFavoriteError(result.error)
      } catch {
        setFavoriteError("Could not update favorite. Check your connection.")
      }
    })
  }

  return { rows, toggleFavorite, favoriteError }
}
