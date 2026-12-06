/**
 * Forced states for the component guide boards. A component carries
 * `data-force="hover|pressed|focus"` and looks exactly as if the user did it;
 * real use is driven by :hover, :active and :focus-visible (never by this).
 */
export type ForcedState = 'hover' | 'pressed' | 'focus'

/** The keyboard focus ring, also when frozen by a board. */
export const FOCUS_RING =
  'data-[force=focus]:outline-2 data-[force=focus]:outline-offset-2 data-[force=focus]:outline-focus'
