import React from 'react'

import { CartView } from './CartView'

export const metadata = { title: 'Сагс · Anime Shop' }

export default function CartPage() {
  return (
    <section>
      <h1>Сагс</h1>
      <CartView />
    </section>
  )
}
