import { describe, expect, it } from "vitest"
import type { NoteDTO } from "./types"
import { mapNoteFromDTO } from "./utils"

describe("mapNoteFromDTO", () => {
  const dto: NoteDTO = {
    id: "note-1",
    author_id: "user-1",
    title: "Test note",
    description: "Note body",
    createdAt: "2026-12-11T12:30:00+03:00",
    hidden: true,
    tags: ["work", "ideas"],
  }

  it("preserves note fields and converts the timestamp to a Date", () => {
    expect(mapNoteFromDTO(dto)).toEqual({
      ...dto,
      createdAt: new Date("2026-12-11T09:30:00Z"),
    })
  })

  it("preserves a visible note with empty tags and description", () => {
    const emptyNote = { ...dto, hidden: false, tags: [], description: "" }

    expect(mapNoteFromDTO(emptyNote)).toMatchObject({
      hidden: false,
      tags: [],
      description: "",
    })
  })
})
