import * as React from "react"

import { loadHighlighter } from "@/lib/highlighter"

export function useHighlightedCode(value: string, language: string) {
  // A trailing newline would render as an extra empty line.
  const code = value.endsWith("\n") ? value.slice(0, -1) : value
  const [loaded, setLoaded] = React.useState<{
    language: string
    highlighter: Awaited<ReturnType<typeof loadHighlighter>>
  } | null>(null)
  const highlighter = loaded?.language === language ? loaded.highlighter : null

  React.useEffect(() => {
    let cancelled = false

    loadHighlighter(language)
      .then((next) => {
        if (!cancelled) {
          setLoaded({ language, highlighter: next })
        }
      })
      .catch(() => {})

    return () => {
      cancelled = true
    }
  }, [language])

  const cacheRef = React.useRef<{
    highlighter: typeof highlighter
    text: string
    lines: React.ReactNode[]
    state?: Parameters<NonNullable<typeof highlighter>["highlight"]>[1]
  }>({ highlighter: null, text: "", lines: [] })

  const [highlighted, setHighlighted] = React.useState<{
    code: string
    highlighter: typeof highlighter
    lines: React.ReactNode[]
  } | null>(null)

  React.useEffect(() => {
    if (!highlighter) {
      cacheRef.current = { highlighter: null, text: "", lines: [] }
      return
    }

    let cancelled = false
    queueMicrotask(() => {
      if (cancelled) return
      let prev = cacheRef.current
      if (prev.highlighter !== highlighter || !code.startsWith(prev.text)) {
        prev = { highlighter, text: "", lines: [] }
      }

      const end = code.lastIndexOf("\n") + 1
      if (end > prev.text.length) {
        const result = highlighter.highlight(
          code.slice(prev.text.length, end - 1),
          prev.state
        )
        prev = {
          highlighter,
          text: code.slice(0, end),
          lines: [...prev.lines, ...result.lines],
          state: result.state,
        }
      }

      cacheRef.current = prev
      const tail = code.slice(end)
      setHighlighted({
        code,
        highlighter,
        lines: [...prev.lines, highlighter.highlight(tail, prev.state).lines[0]],
      })
    })

    return () => {
      cancelled = true
    }
  }, [code, highlighter])

  return React.useMemo(() => {
    if (
      highlighter &&
      highlighted &&
      highlighted.code === code &&
      highlighted.highlighter === highlighter
    ) {
      return highlighted.lines
    }
    return code.split("\n")
  }, [code, highlighter, highlighted])
}
