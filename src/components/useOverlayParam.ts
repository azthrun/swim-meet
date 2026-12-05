import { useEffect, useRef } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'

/**
 * A sheet or modal kept open by one query parameter, so the phone's back gesture closes it
 * instead of leaving the screen behind it, and coming back to the screen reopens it.
 * Opening and closing never move the page's scroll.
 */
export function useOverlayParam(key: string) {
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  // Set on the history entry this overlay pushed, so closing can step back over it.
  const opened = (location.state as { opened?: unknown } | null)?.opened === key
  // Stepping back lands on popstate, a moment later; until then the overlay is still up, and a
  // second tap would step back again, off the screen behind it.
  const steppingBack = useRef(false)
  useEffect(() => {
    steppingBack.current = false
  }, [location.key])

  const write = (next: URLSearchParams, replace: boolean, pushed: boolean) =>
    setParams(next, { replace, state: pushed ? { opened: key } : undefined, preventScrollReset: true })

  const go = (value: string | null, replace: boolean, pushed: boolean, drop: readonly string[] = []) => {
    const next = new URLSearchParams(params)
    for (const name of drop) next.delete(name)
    if (value) next.set(key, value)
    else next.delete(key)
    write(next, replace, pushed)
  }

  return {
    value: params.get(key),
    /** Opens on `value`, clearing `drop`: parameters that belong to the overlay's previous opening. */
    open: (value: string, drop?: readonly string[]) => go(value, false, true, drop),
    /** Moves to another value in place: the overlay stays one step of history deep. */
    advance: (value: string) => go(value, true, opened),
    /** Sets or clears another parameter of this opening in place, still closable by one step back. */
    setExtra: (name: string, value: string | null) => {
      const next = new URLSearchParams(params)
      if (value === null) next.delete(name)
      else next.set(name, value)
      write(next, true, opened)
    },
    // Opened from a link there is no step to take back.
    close: (drop?: readonly string[]) => {
      if (!opened) return go(null, true, false, drop)
      if (steppingBack.current) return
      steppingBack.current = true
      return navigate(-1)
    },
  }
}
