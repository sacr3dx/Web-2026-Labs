import { useEffect, useState } from "react"

export function useDebounce(value: string, delayMs: number): string {
  const [debouncedValue, setDebouncedValue] = useState(value)

  useEffect(() => {
    const timeoutId = window.setTimeout(
      () => setDebouncedValue(value),
      delayMs
    )

    return () => window.clearTimeout(timeoutId)
  }, [value, delayMs])

  return debouncedValue
}
