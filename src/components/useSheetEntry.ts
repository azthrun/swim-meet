import { useOverlayParam } from './useOverlayParam'

/** Which entry the time entry sheet is open on, kept in the URL (`entry=`). */
export function useSheetEntry() {
  const overlay = useOverlayParam('entry')
  return {
    entryId: overlay.value,
    open: (entryId: string) => overlay.open(entryId),
    /** "Save and next": the sheet stays one step of history deep however far it walks. */
    advance: overlay.advance,
    close: () => overlay.close(),
  }
}
