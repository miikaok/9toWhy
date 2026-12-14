/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  use,
  useDeferredValue,
  useContext,
  useEffect,
  useMemo,
  type ReactNode,
} from "react"
import en from "@/i18n/locales/en.json"
import type { AppLocale } from "@/i18n/types"

type Primitive = string | number
type InterpolationMap = Record<string, Primitive>
type MessageTree = Record<string, unknown>

const loaders = {
  fi: () => import("./locales/fi.json"),
  sv: () => import("./locales/sv.json"),
  pl: () => import("./locales/pl.json"),
  es: () => import("./locales/es.json"),
} satisfies Record<
  Exclude<AppLocale, "en">,
  () => Promise<{ default: MessageTree }>
>

// React retries a suspended render. Reuse its original import promise.
const dictionaries = new Map<AppLocale, Promise<MessageTree>>()

function loadDictionary(locale: Exclude<AppLocale, "en">) {
  let dictionary = dictionaries.get(locale)
  if (!dictionary) {
    dictionary = loaders[locale]()
      .then((module) => module.default)
      .catch((error) => {
        console.warn("Unable to load translations", locale, error)
        return en
      })
    dictionaries.set(locale, dictionary)
  }
  return dictionary
}

interface I18nContextValue {
  locale: AppLocale
  t: (key: string, vars?: InterpolationMap) => string
}

const I18nContext = createContext<I18nContextValue | undefined>(undefined)

function getByPath(source: MessageTree, path: string): unknown {
  return path.split(".").reduce<unknown>((acc, segment) => {
    if (typeof acc !== "object" || acc === null) return undefined
    return (acc as Record<string, unknown>)[segment]
  }, source)
}

function interpolate(template: string, vars?: InterpolationMap): string {
  if (!vars) return template
  return template.replace(/\{(\w+)\}/g, (_, name: string) => {
    const value = vars[name]
    return value === undefined ? `{${name}}` : String(value)
  })
}

export function I18nProvider({
  children,
  locale: requestedLocale,
}: {
  children: ReactNode
  locale: AppLocale
}) {
  const locale = useDeferredValue(requestedLocale)
  const dictionary =
    locale === "en" || !Object.hasOwn(loaders, locale)
      ? en
      : use(loadDictionary(locale))

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      t: (key, vars) => {
        const localValue = getByPath(dictionary, key)
        const fallbackValue =
          typeof localValue === "string" ? localValue : getByPath(en, key)
        return interpolate(
          typeof fallbackValue === "string" ? fallbackValue : key,
          vars
        )
      },
    }),
    [locale, dictionary]
  )

  useEffect(() => {
    document.documentElement.lang = locale
    document.title = value.t("app.title")
    const description = document.querySelector('meta[name="description"]')
    if (description) {
      description.setAttribute("content", value.t("app.description"))
    }
  }, [locale, value])

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18nContext() {
  const ctx = useContext(I18nContext)
  if (!ctx) {
    throw new Error("useI18nContext must be used within I18nProvider")
  }
  return ctx
}
