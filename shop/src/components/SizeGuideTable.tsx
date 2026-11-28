import React from 'react'

import type { SizeGuide } from '@/payload-types'

const split = (s: string) => s.split(',').map((x) => x.trim())

export function SizeGuideTable({
  guide,
  exchangeNote,
  bare,
}: {
  guide: SizeGuide
  exchangeNote?: string | null
  /** true бол эвхэгддэг <details>-гүйгээр (жишээ: tab дотор) */
  bare?: boolean
}) {
  const columns = split(guide.columns)
  const rows = (guide.rows ?? []).map((r) => split(r.cells))

  const body = (
    <>
      <div className="size-guide-scroll">
        <table>
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c} scope="col">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((cells, i) => (
              <tr key={i}>
                {columns.map((_, j) =>
                  j === 0 ? (
                    <th key={j} scope="row">
                      {cells[j] ?? ''}
                    </th>
                  ) : (
                    <td key={j}>{cells[j] ?? ''}</td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {guide.note && <p className="muted">{guide.note}</p>}
      {exchangeNote && <p className="exchange-note">{exchangeNote}</p>}
    </>
  )

  if (bare) return <div className="size-guide bare">{body}</div>
  return (
    <details className="size-guide">
      <summary>Хэмжээний хүснэгт</summary>
      {body}
    </details>
  )
}
