// @vitest-environment jsdom

import {
  act,
  cleanup,
  renderHook,
} from "@testing-library/react"
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest"
import { useDebounce } from "./useDebounce"

beforeEach(() => vi.useFakeTimers())

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe("useDebounce", () => {
  it("returns the initial value immediately and delays subsequent changes", () => {
    const { result, rerender } = renderHook(
      (value) => useDebounce(value, 300),
      {
        initialProps: "initial",
      }
    )
    expect(result.current).toBe("initial")

    rerender("updated")
    act(() => {
      vi.advanceTimersByTime(299)
    })
    expect(result.current).toBe("initial")

    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(result.current).toBe("updated")
  })

  it("restarts the timer when another value arrives", () => {
    const { result, rerender } = renderHook(
      (value) => useDebounce(value, 300),
      {
        initialProps: "",
      }
    )

    rerender("w")
    act(() => {
      vi.advanceTimersByTime(200)
    })
    rerender("work")
    act(() => {
      vi.advanceTimersByTime(100)
    })
    expect(result.current).toBe("")

    act(() => {
      vi.advanceTimersByTime(200)
    })
    expect(result.current).toBe("work")
  })

  it("clears the pending timer on unmount", () => {
    const { rerender, unmount } = renderHook(
      (value) => useDebounce(value, 300),
      {
        initialProps: "",
      }
    )

    rerender("work")
    expect(vi.getTimerCount()).toBe(1)
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})
