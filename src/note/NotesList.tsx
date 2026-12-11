import { useCallback } from "react"
import {
  useMutation,
  useQueryClient,
  type InfiniteData,
} from "@tanstack/react-query"
import NoteCard from "./NoteCard"
import type { Note } from "../application/types"
import {
  deleteNotes,
  type NotesPage,
} from "../application/api"

interface Props {
  notes: Note[]
  tagFilter: string[]
  error: Error | null
  isLoading: boolean
  fetchNextPage: () => void
  hasNextPage: boolean
  isFetchingNextPage: boolean
}

export default function NotesList({
  notes,
  tagFilter,
  error,
  isLoading,
  fetchNextPage,
  hasNextPage,
  isFetchingNextPage,
}: Props) {
  const queryClient = useQueryClient()

  const { mutate: removeNotes, error: deleteError } =
    useMutation({
      mutationFn: deleteNotes,
      onMutate: async (ids) => {
        await queryClient.cancelQueries({
          queryKey: ["notes"],
        })

        const previous = queryClient.getQueriesData<
          InfiniteData<NotesPage>
        >({ queryKey: ["notes"] })

        queryClient.setQueriesData<InfiniteData<NotesPage>>(
          { queryKey: ["notes"] },
          (old) =>
            old && {
              ...old,
              pages: old.pages.map((page) => ({
                ...page,
                notes: page.notes.filter(
                  (note) => !ids.includes(note.id)
                ),
              })),
            }
        )

        return { previous }
      },
      onError: (_err, _ids, context) => {
        context?.previous.forEach(([key, data]) => {
          queryClient.setQueryData(key, data)
        })
      },
      onSuccess: () => {
        queryClient.invalidateQueries({
          queryKey: ["notes"],
        })
      },
    })

  const handleDelete = useCallback(
    (id: Note["id"]) => removeNotes([id]),
    [removeNotes]
  )

  const filterNotes = (notes: Note[]): Note[] =>
    tagFilter.length
      ? notes.filter((note) =>
          note.tags.some((tag) => tagFilter.includes(tag))
        )
      : notes

  return (
    <>
      {error && (
        <p className="text-red-500">{error.message}</p>
      )}
      {deleteError && (
        <p className="text-red-500">
          {deleteError.message}
        </p>
      )}

      {isLoading ? (
        <p className="text-gray-500">Loading...</p>
      ) : notes.length === 0 ? (
        <p className="text-gray-500">
          You have no notes yet
        </p>
      ) : filterNotes(notes).length === 0 ? (
        <p className="text-gray-500">
          No notes match the selected filters
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          {filterNotes(notes).map((note) => (
            <NoteCard
              key={note.id}
              note={note}
              onDelete={handleDelete}
            />
          ))}

          {hasNextPage && (
            <button
              type="button"
              onClick={() => fetchNextPage()}
              disabled={isFetchingNextPage}
              className="self-center px-4 py-2 text-sm font-medium text-blue-600 rounded-md hover:bg-blue-50 focus:outline-none focus:ring-2 focus:ring-blue-500/50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {isFetchingNextPage
                ? "Loading..."
                : "Load more"}
            </button>
          )}
        </div>
      )}
    </>
  )
}
