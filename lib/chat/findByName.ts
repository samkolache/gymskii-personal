export function findByName<Item extends { name: string }>(
  items: Item[],
  name: string,
  kind: "exercise" | "workout",
): Item | string {
  const exact = items.find((item) => item.name === name)
  if (exact) return exact

  const wanted = name.toLowerCase()
  const sameName = items.filter((item) => item.name.toLowerCase() === wanted)
  const similar = items.filter((item) => item.name.toLowerCase().includes(wanted))
  const matches = sameName.length > 0 ? sameName : similar

  if (matches.length === 1) return matches[0]
  if (matches.length === 0) {
    return `Nothing was proposed. They have no ${kind} called "${name}".`
  }
  const names = matches.map((item) => `"${item.name}"`).join(", ")
  return `Nothing was proposed. "${name}" matches several ${kind}s: ${names}. Ask which one they mean.`
}
