import Link from 'next/link'
import React from 'react'

import { getStoreSettings, hasContact, telHref } from '@/lib/settings'

export async function Footer() {
  const { contact } = await getStoreSettings()

  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-brand">
          <p className="brand">
            Anime Shop <span className="brand-jp" lang="ja">アニメ店</span>
          </p>
          <p>Анимэ бараа, хувцас, гутал, дагалдах хэрэгсэл. Захиалснаас хойш 2–4 долоо хоногт Улаанбаатарт хүргэнэ.</p>
        </div>

        <nav className="footer-col" aria-label="Худалдан авалт">
          <h2>Худалдан авалт</h2>
          <ul>
            <li>
              <Link href="/how-to-order">Хэрхэн захиалах вэ</Link>
            </li>
            <li>
              <Link href="/how-to-order#delivery">Хүргэлтийн үнэ</Link>
            </li>
            <li>
              <Link href="/orders">Миний захиалга</Link>
            </li>
          </ul>
        </nav>

        {hasContact(contact) && (
          <div className="footer-col">
            <h2>Холбоо барих</h2>
            <ul>
              {contact?.phone && (
                <li>
                  <a href={telHref(contact.phone)}>{contact.phone}</a>
                </li>
              )}
              {contact?.email && (
                <li>
                  <a href={`mailto:${contact.email}`}>{contact.email}</a>
                </li>
              )}
              {contact?.facebookUrl && (
                <li>
                  <a href={contact.facebookUrl} target="_blank" rel="noopener noreferrer">
                    Facebook
                  </a>
                </li>
              )}
              {contact?.instagramUrl && (
                <li>
                  <a href={contact.instagramUrl} target="_blank" rel="noopener noreferrer">
                    Instagram
                  </a>
                </li>
              )}
              {contact?.hours && <li className="muted">{contact.hours}</li>}
            </ul>
          </div>
        )}
      </div>
      <p className="footer-copy">© {new Date().getFullYear()} Anime Shop</p>
    </footer>
  )
}
