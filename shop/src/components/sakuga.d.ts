import type React from 'react'

type SakugaProps = React.HTMLAttributes<HTMLElement> & Record<string, unknown>

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'sakuga-button': SakugaProps
      'sakuga-toast': SakugaProps
      'sakuga-tabs': SakugaProps
      'sakuga-rating': SakugaProps
      'sakuga-progress': SakugaProps
      'sakuga-checkbox': SakugaProps
      'sakuga-input': SakugaProps
      'sakuga-tooltip': SakugaProps
    }
  }
}
