'use client'

import React, { useState } from 'react'

export function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      // Clipboard хаалттай бол хэрэглэгч гараар хуулна, утга нь хажууд нь харагдаж байгаа
    }
  }

  return (
    <button type="button" className="copy-button" onClick={copy} aria-label={`${label} хуулах`}>
      {copied ? 'Хуулсан' : 'Хуулах'}
    </button>
  )
}
