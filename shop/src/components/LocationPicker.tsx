'use client'

import 'leaflet/dist/leaflet.css'

import type { Map as LeafletMap, Marker } from 'leaflet'
import React, { useEffect, useRef, useState } from 'react'

import { formatMnt } from '@/lib/format'
import { isInUbArea, type LatLng, UB_CENTER } from '@/lib/geo'

type Zone = { id: string; name: string; feeMnt: number; area?: unknown }

type Props = {
  zones: Zone[]
  value: LatLng | null
  onChange: (p: LatLng) => void
  invalid?: boolean
  describedBy?: string
}

export function LocationPicker({ zones, value, onChange, invalid, describedBy }: Props) {
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<LeafletMap | null>(null)
  const marker = useRef<Marker | null>(null)
  const leaflet = useRef<typeof import('leaflet') | null>(null)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const [geoError, setGeoError] = useState<string | null>(null)
  const [locating, setLocating] = useState(false)

  // Газрын зургийг нэг удаа үүсгэнэ. Leaflet нь window шаарддаг тул browser-т л ачаална.
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const L = (await import('leaflet')).default
      if (cancelled || !el.current || map.current) return
      leaflet.current = L
      const m = L.map(el.current, { center: [UB_CENTER.lat, UB_CENTER.lng], zoom: 12 })
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(m)

      for (const z of zones) {
        if (!z.area) continue
        L.geoJSON(z.area as GeoJSON.GeoJsonObject, {
          style: {
            color: '#1d1a4a',
            weight: 2,
            dashArray: '6 6',
            fillColor: '#8f8df7',
            fillOpacity: 0.12,
          },
          interactive: false,
        })
          .bindTooltip(`${z.name}: ${formatMnt(z.feeMnt)}`, { sticky: true })
          .addTo(m)
      }

      m.on('click', (e) => onChangeRef.current({ lat: e.latlng.lat, lng: e.latlng.lng }))
      map.current = m
      if (value) placeMarker(value)
    })()
    return () => {
      cancelled = true
      map.current?.remove()
      map.current = null
      marker.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function placeMarker(p: LatLng) {
    const L = leaflet.current
    const m = map.current
    if (!L || !m) return
    if (!marker.current) {
      marker.current = L.marker([p.lat, p.lng], {
        draggable: true,
        keyboard: true,
        title: 'Хүргэлтийн байршил',
        icon: L.divIcon({ className: 'map-pin', iconSize: [28, 28], iconAnchor: [14, 28] }),
      }).addTo(m)
      marker.current.on('dragend', () => {
        const ll = marker.current!.getLatLng()
        onChangeRef.current({ lat: ll.lat, lng: ll.lng })
      })
    } else {
      marker.current.setLatLng([p.lat, p.lng])
    }
  }

  // Гадаас (товч, чирэх) өөрчлөгдсөн байршлыг тэмдэглэгээнд тусгана
  useEffect(() => {
    if (value) placeMarker(value)
  }, [value])

  const useMyLocation = () => {
    setGeoError(null)
    if (!('geolocation' in navigator)) {
      setGeoError('Энэ browser байршил тодорхойлж чадахгүй. Газрын зураг дээр дарж сонгоно уу.')
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false)
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude }
        if (!isInUbArea(p)) {
          setGeoError(
            'Таны байршил Улаанбаатараас гадуур байна. Хүргэх цэгээ газрын зураг дээр сонгоно уу.',
          )
          return
        }
        map.current?.setView([p.lat, p.lng], 16)
        onChange(p)
      },
      () => {
        setLocating(false)
        setGeoError('Байршил авах зөвшөөрөл олгогдсонгүй. Газрын зураг дээр дарж сонгоно уу.')
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    )
  }

  const useMapCenter = () => {
    const c = map.current?.getCenter()
    if (c) onChange({ lat: c.lat, lng: c.lng })
  }

  return (
    <div className="location-picker">
      <div
        ref={el}
        className={invalid ? 'map invalid' : 'map'}
        role="application"
        aria-label="Хүргэлтийн байршил сонгох газрын зураг. Сум товчоор зөөж, доорх товчоор төвд нь цэг тавина."
        aria-describedby={describedBy}
      />
      <div className="map-actions">
        <button type="button" className="chip" onClick={useMyLocation} disabled={locating}>
          {locating ? 'Хайж байна…' : 'Миний байршил'}
        </button>
        <button type="button" className="chip" onClick={useMapCenter}>
          Газрын зургийн төвд тавих
        </button>
      </div>
      {geoError && <p className="field-error">{geoError}</p>}
    </div>
  )
}
