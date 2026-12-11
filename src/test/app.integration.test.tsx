// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react"
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest"
import type { NoteDTO } from "../application/types"

const user = {
  id: "reader",
  email: "reader@example.com",
  password: "example",
}
const workNote: NoteDTO = {
  id: "work",
  author_id: user.id,
  title: "Work plan",
  description: "First draft",
  createdAt: "2026-12-10T09:30:00Z",
  hidden: false,
  tags: ["work"],
}
const homeNote: NoteDTO = {
  ...workNote,
  id: "home",
  title: "Home plans",
  tags: ["home"],
}
const hiddenNote: NoteDTO = {
  ...workNote,
  id: "hidden",
  title: "Private draft",
  hidden: true,
}
const fetchStub = vi.fn<typeof fetch>()

async function renderApp(path: string, signedIn = true) {
  window.history.replaceState(null, "", path)
  if (signedIn)
    localStorage.setItem("user", JSON.stringify(user))
  const { default: App } = await import("../App")
  render(<App />)
}

function fillField(placeholder: string, value: string) {
  const field = screen.getByPlaceholderText(placeholder)
  fireEvent.change(field, { target: { value } })
  fireEvent.blur(field)
}

async function submit(label: string) {
  const button = screen.getByRole<HTMLButtonElement>(
    "button",
    { name: label }
  )
  await waitFor(() => expect(button.disabled).toBe(false))
  fireEvent.click(button)
}

beforeEach(() => {
  vi.resetModules()
  vi.stubEnv("API_URL", "http://notes.test")
  fetchStub.mockReset()
  vi.stubGlobal("fetch", fetchStub)
})

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe("notes list", () => {
  it("loads the next page, filters by tag, searches by title, and shows hidden notes on request", async () => {
    fetchStub.mockImplementation(async (input) => {
      const { pathname, searchParams } = new URL(
        String(input)
      )
      expect(pathname).toBe("/notes")
      expect(searchParams.get("author_id")).toBe(user.id)
      if (
        searchParams.get("title:contains") === "Private"
      ) {
        return Response.json({
          data: searchParams.has("hidden")
            ? []
            : [hiddenNote],
          next: null,
        })
      }
      return searchParams.get("_page") === "2"
        ? Response.json({ data: [homeNote], next: null })
        : Response.json({ data: [workNote], next: 2 })
    })

    await renderApp("/notes")
    await screen.findByRole("heading", {
      name: workNote.title,
    })
    expect(
      new URL(
        String(fetchStub.mock.calls[0][0])
      ).searchParams.get("hidden")
    ).toBe("false")
    expect(
      screen.queryByRole("heading", {
        name: homeNote.title,
      })
    ).toBeNull()

    fireEvent.click(
      screen.getByRole("button", { name: "Load more" })
    )
    await screen.findByRole("heading", {
      name: homeNote.title,
    })
    expect(
      screen.getByRole("heading", { name: workNote.title })
    ).toBeTruthy()

    fireEvent.click(screen.getByLabelText("home"))
    expect(
      screen.queryByRole("heading", {
        name: workNote.title,
      })
    ).toBeNull()
    expect(
      screen.getByRole("heading", { name: homeNote.title })
    ).toBeTruthy()

    fireEvent.change(
      screen.getByPlaceholderText("Search"),
      { target: { value: "  Private  " } }
    )
    await screen.findByText("You have no notes yet")
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Show Hidden" })
    )
    await screen.findByRole("heading", {
      name: hiddenNote.title,
    })
  })

  it("shows a loading error from the server", async () => {
    fetchStub.mockResolvedValue(
      new Response(null, { status: 503 })
    )

    await renderApp("/notes")

    await screen.findByText(
      "Server responded 503",
      {},
      { timeout: 10_000 }
    )
  }, 12_000)

  it("restores a note when an optimistic deletion fails", async () => {
    let finishDeletion!: (response: Response) => void
    const deletion = new Promise<Response>((resolve) => {
      finishDeletion = resolve
    })
    fetchStub.mockImplementation(async (_input, init) => {
      if (init?.method === "DELETE") return deletion
      return Response.json({ data: [workNote], next: null })
    })

    await renderApp("/notes")
    await screen.findByRole("heading", {
      name: workNote.title,
    })
    fireEvent.click(
      screen.getByRole("button", { name: "Delete" })
    )
    await screen.findByText("You have no notes yet")

    finishDeletion(new Response(null, { status: 503 }))
    await screen.findByText("Delete error 1")
    await screen.findByRole("heading", {
      name: workNote.title,
    })
    expect(fetchStub).toHaveBeenCalledWith(
      "http://notes.test/notes/work",
      { method: "DELETE" }
    )
  })
})

describe("note forms", () => {
  it("creates a note, opens it, saves edits, and deletes it", async () => {
    let savedNote: NoteDTO | undefined
    fetchStub.mockImplementation(async (input, init) => {
      const { pathname } = new URL(String(input))
      if (
        pathname === "/notes" &&
        init?.method === "POST"
      ) {
        savedNote = {
          ...JSON.parse(String(init.body)),
          id: "created",
        }
        return Response.json(savedNote, { status: 201 })
      }
      if (
        pathname === "/notes/created" &&
        init?.method === "PATCH"
      ) {
        savedNote = {
          ...savedNote,
          ...JSON.parse(String(init.body)),
        }
        return Response.json(savedNote)
      }
      if (
        pathname === "/notes/created" &&
        init?.method === "DELETE"
      ) {
        savedNote = undefined
        return new Response(null, { status: 204 })
      }
      if (pathname === "/notes/created")
        return Response.json(savedNote)
      if (pathname === "/notes") {
        return Response.json({
          data: savedNote ? [savedNote] : [],
          next: null,
        })
      }
      throw new Error(
        `Unexpected request: ${String(input)}`
      )
    })

    await renderApp("/notes/new")
    fillField("Title", "   ")
    await screen.findByText("Title is required")
    fillField("Title", "  Integration note  ")
    fillField("Description", "  Initial draft  ")
    fillField(
      "Tags (comma separated)",
      "test, , integration"
    )
    await submit("Add Note")

    fireEvent.click(
      await screen.findByRole("heading", {
        name: "Integration note",
      })
    )
    fireEvent.click(
      await screen.findByRole("link", { name: "Edit Note" })
    )
    await screen.findByDisplayValue("Initial draft")
    await screen.findByDisplayValue("test, integration")
    fillField("Title", "Edited note")
    await submit("Save Note")

    await screen.findByText("Edited note")
    fireEvent.click(
      screen.getByRole("link", { name: "Back to notes" })
    )
    await screen.findByRole("heading", {
      name: "Edited note",
    })
    fireEvent.click(
      screen.getByRole("button", { name: "Delete" })
    )
    await waitFor(() => expect(savedNote).toBeUndefined())
    await screen.findByText("You have no notes yet")
  })
})

describe("authentication", () => {
  it("redirects an anonymous visitor to login, then lets the user sign in and out", async () => {
    fetchStub.mockImplementation(async (input) => {
      const { pathname } = new URL(String(input))
      if (pathname === "/users")
        return Response.json([user])
      if (pathname === "/notes")
        return Response.json({ data: [], next: null })
      throw new Error(
        `Unexpected request: ${String(input)}`
      )
    })

    await renderApp("/notes", false)
    await screen.findByPlaceholderText("Email")
    fillField("Email", user.email)
    fillField("Password", user.password)
    await submit("Login")

    await screen.findByText("You have no notes yet")
    expect(
      JSON.parse(localStorage.getItem("user")!)
    ).toEqual(user)
    fireEvent.click(
      screen.getByRole("button", { name: "Logout" })
    )
    await screen.findByPlaceholderText("Email")
    expect(localStorage.getItem("user")).toBe("null")
  })
})
