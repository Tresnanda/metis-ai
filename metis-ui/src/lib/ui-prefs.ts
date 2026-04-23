import { useEffect, useMemo, useState } from 'react'
import type { Density, PageUiPrefs } from './types'

const STORAGE_PREFIX = 'metis-ui:prefs'
const DEFAULT_PREFS: PageUiPrefs = {
  density: 'comfortable',
}
const memoryStorage = new Map<string, string>()

function hasWindow() {
  return typeof window !== 'undefined'
}

function storageKey(pageKey: string) {
  return `${STORAGE_PREFIX}:${pageKey}`
}

function canUseLocalStorage() {
  return (
    hasWindow() &&
    typeof window.localStorage?.getItem === 'function' &&
    typeof window.localStorage?.setItem === 'function'
  )
}

function readStoredValue(key: string) {
  if (canUseLocalStorage()) {
    return window.localStorage.getItem(key)
  }

  return memoryStorage.get(key) ?? null
}

function writeStoredValue(key: string, value: string) {
  if (canUseLocalStorage()) {
    window.localStorage.setItem(key, value)
    return
  }

  memoryStorage.set(key, value)
}

function safeParsePrefs(raw: string | null | undefined): PageUiPrefs {
  if (!raw) {
    return DEFAULT_PREFS
  }

  try {
    const parsed = JSON.parse(raw) as Partial<PageUiPrefs>

    return {
      density:
        parsed.density === 'compact' || parsed.density === 'comfortable' || parsed.density === 'spacious'
          ? parsed.density
          : DEFAULT_PREFS.density,
    }
  } catch {
    return DEFAULT_PREFS
  }
}

export function getUiPrefs(pageKey: string): PageUiPrefs {
  return safeParsePrefs(readStoredValue(storageKey(pageKey)))
}

export function setUiPrefs(pageKey: string, prefs: Partial<PageUiPrefs>) {
  const nextPrefs: PageUiPrefs = {
    ...getUiPrefs(pageKey),
    ...prefs,
    density:
      prefs.density === 'compact' || prefs.density === 'comfortable' || prefs.density === 'spacious'
        ? prefs.density
        : getUiPrefs(pageKey).density,
  }

  writeStoredValue(storageKey(pageKey), JSON.stringify(nextPrefs))
  return nextPrefs
}

export function getPageDensity(pageKey: string, fallback: Density = 'comfortable') {
  return getUiPrefs(pageKey).density ?? fallback
}

export function setPageDensity(pageKey: string, density: Density) {
  return setUiPrefs(pageKey, { density })
}

export function usePageUiPrefs(pageKey: string) {
  const initialPrefs = useMemo(() => getUiPrefs(pageKey), [pageKey])
  const [prefs, setPrefs] = useState<PageUiPrefs>(initialPrefs)

  useEffect(() => {
    setPrefs(getUiPrefs(pageKey))
  }, [pageKey])

  const updatePrefs = (next: Partial<PageUiPrefs>) => {
    setPrefs(setUiPrefs(pageKey, next))
  }

  return [prefs, updatePrefs] as const
}

export function usePageDensity(pageKey: string) {
  const [prefs, setPrefs] = usePageUiPrefs(pageKey)

  return [prefs.density, (density: Density) => setPrefs({ density })] as const
}
