import { QueryClient } from "@tanstack/react-query"
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest"
import type { NoteDTO } from "./types"

const apiUrl = "http://notes.test"
const fetchStub = vi.fn<typeof fetch>()
const client = new QueryClient()
const note: NoteDTO = {
  id: "note-1",
  author_id: "user-1",
  title: "Work plan",
  description: "Draft",
  createdAt: "2026-12-11T09:30:00Z",
  hidden: false,
  tags: ["work"],
}
const credentials = {
  email: "user+notes@example.com",
  password: "example",
}
const user = { id: "user-1", ...credentials }
let api: typeof import("./api")

beforeAll(async () => {
  vi.stubEnv("API_URL", apiUrl)
  api = await import("./api")
})

beforeEach(() => {
  fetchStub.mockReset()
  vi.stubGlobal("fetch", fetchStub)
})

afterEach(() => vi.unstubAllGlobals())
afterAll(() => vi.unstubAllEnvs())

describe("notes API", () => {
  const context = {
    client,
    signal: new AbortController().signal,
    meta: undefined,
  }
  const listContext = {
    ...context,
    queryKey: ["notes", "hidden=false"] as const,
    pageParam: 2,
    direction: "forward" as const,
  }

  it("requests a page with the current filters and maps the response", async () => {
    fetchStub.mockResolvedValue(
      Response.json({ data: [note], next: 3 })
    )

    await expect(
      api.fetchNotes(listContext)
    ).resolves.toEqual({
      notes: [
        { ...note, createdAt: new Date(note.createdAt) },
      ],
      nextPage: 3,
    })
    expect(fetchStub).toHaveBeenCalledWith(
      `${apiUrl}/notes?hidden=false&_page=2&_per_page=6`,
      { signal: context.signal }
    )
  })

  it("rejects a failed page request", async () => {
    fetchStub.mockResolvedValue(
      new Response(null, { status: 503 })
    )

    await expect(
      api.fetchNotes(listContext)
    ).rejects.toThrow("Server responded 503")
  })

  it("loads an individual note with the supplied signal", async () => {
    fetchStub.mockResolvedValue(Response.json(note))

    await expect(
      api.fetchNote({
        ...context,
        queryKey: ["note", note.id],
      })
    ).resolves.toEqual({
      ...note,
      createdAt: new Date(note.createdAt),
    })
    expect(fetchStub).toHaveBeenCalledWith(
      `${apiUrl}/notes/${note.id}`,
      {
        signal: context.signal,
      }
    )
  })

  it("posts a new note as JSON", async () => {
    const newNote = {
      author_id: note.author_id,
      title: note.title,
      description: note.description,
      hidden: note.hidden,
      tags: note.tags,
      createdAt: new Date(note.createdAt),
    }
    const response = Response.json(note, { status: 201 })
    fetchStub.mockResolvedValue(response)

    await expect(api.createNote(newNote)).resolves.toBe(
      response
    )
    expect(fetchStub).toHaveBeenCalledWith(
      `${apiUrl}/notes`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newNote),
      }
    )
  })

  it("patches the requested note with its editable fields", async () => {
    const changes = {
      title: "Updated",
      description: "",
      hidden: true,
      tags: [],
    }
    fetchStub.mockResolvedValue(
      Response.json({ ...note, ...changes })
    )

    await api.updateNote({ id: note.id, ...changes })
    expect(fetchStub).toHaveBeenCalledWith(
      `${apiUrl}/notes/${note.id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(changes),
      }
    )
  })

  it("deletes each requested note", async () => {
    fetchStub.mockResolvedValue(
      new Response(null, { status: 204 })
    )

    await expect(
      api.deleteNotes(["one", "two"])
    ).resolves.toBeUndefined()
    expect(fetchStub.mock.calls).toEqual([
      [`${apiUrl}/notes/one`, { method: "DELETE" }],
      [`${apiUrl}/notes/two`, { method: "DELETE" }],
    ])
  })

  it("counts failed deletions", async () => {
    fetchStub
      .mockResolvedValueOnce(
        new Response(null, { status: 204 })
      )
      .mockResolvedValueOnce(
        new Response(null, { status: 404 })
      )

    await expect(
      api.deleteNotes(["one", "missing"])
    ).rejects.toThrow("Delete error 1")
  })
})

describe("users API", () => {
  it("returns the matching user and encodes the email in the request", async () => {
    fetchStub.mockResolvedValue(Response.json([user]))

    await expect(api.login(credentials)).resolves.toEqual(
      user
    )
    expect(fetchStub).toHaveBeenCalledWith(
      `${apiUrl}/users?email=user%2Bnotes%40example.com`
    )
  })

  it("rejects login when the user is missing", async () => {
    fetchStub.mockResolvedValue(Response.json([]))

    await expect(api.login(credentials)).rejects.toThrow(
      "Invalid email or password"
    )
  })

  it("rejects login when the password differs", async () => {
    fetchStub.mockResolvedValue(
      Response.json([{ ...user, password: "different" }])
    )

    await expect(api.login(credentials)).rejects.toThrow(
      "Invalid email or password"
    )
  })

  it("posts registration data and returns the created user", async () => {
    fetchStub.mockResolvedValue(
      Response.json(user, { status: 201 })
    )

    await expect(
      api.registerUser(credentials)
    ).resolves.toEqual(user)
    expect(fetchStub).toHaveBeenCalledWith(
      `${apiUrl}/users`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(credentials),
      }
    )
  })
})
