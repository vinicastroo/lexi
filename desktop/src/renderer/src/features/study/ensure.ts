/**
 * Every endpoint used by Study, Session and Stats returns a body; an empty one (a 204 or a
 * proxy hiccup) is a bug worth failing loudly instead of rendering half a screen.
 */
export function ensure<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('The engine answered without a body')
  return value
}
