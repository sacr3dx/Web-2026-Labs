import NoteFilterForm from "../forms/NoteFilterForm"
import NotesList from "../note/NotesList"
import { useInfiniteQuery } from "@tanstack/react-query"
import { fetchNotes } from "../application/api"
import { useMemo, useState } from "react"
import { useAuthContext } from "../hooks/useAuthContext"
import { useDebounce } from "../hooks/useDebounce"
import { Link } from "react-router"

export default function NotesPages() {
  const { user } = useAuthContext()

  const [search, setSearch] = useState("")
  const [showHidden, setShowHidden] = useState(false)
  const [sort, setSort] = useState("")
  const [selectedTags, setSelectedTags] = useState<string[]>([])

  const params = new URLSearchParams({ author_id: user!.id })
  const title = useDebounce(search.trim(), 300)
  if (title) params.set("title:contains", title)
  if (!showHidden) params.set("hidden", "false")
  if (sort) params.set("_sort", sort)

  const {
    data,
    error,
    isLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ["notes", params.toString()] as const,
    queryFn: fetchNotes,
    initialPageParam: 1,
    getNextPageParam: (lastPage) => lastPage.nextPage,
  })

  const { notes, tags } = useMemo(() => {
    const notes = data?.pages.flatMap((page) => page.notes) ?? []
    const tags = Array.from(new Set(notes.flatMap((note) => note.tags)))
    return { notes, tags }
  }, [data])

  const activeTags = useMemo(
    () => selectedTags.filter((tag) => tags.includes(tag)),
    [selectedTags, tags]
  )

  return (
    <div className="min-h-screen bg-[#fafafa] text-[#1a1a1a] font-sans antialiased p-6">
      <div className="max-w-240 mx-auto">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-2xl font-semibold m-0">
            Your notes:
          </h1>
          <Link
            to="/notes/new"
            className="inline-block px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:ring-offset-2 transition-colors no-underline"
          >
            Create Note
          </Link>
        </div>

        <div className="flex items-start gap-6">
          <div className="flex-1 min-w-0">
            <NotesList
              notes={notes}
              tagFilter={activeTags}
              error={error}
              isLoading={isLoading}
              fetchNextPage={fetchNextPage}
              hasNextPage={hasNextPage}
              isFetchingNextPage={isFetchingNextPage}
            />
          </div>

          <div className="w-70 shrink-0 sticky top-6">
            <NoteFilterForm
              search={search}
              onSearchChange={setSearch}
              showHidden={showHidden}
              onShowHiddenChange={setShowHidden}
              sort={sort || "-createdAt"}
              onSortChange={setSort}
              tags={tags}
              selectedTags={activeTags}
              onTagsChange={setSelectedTags}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
