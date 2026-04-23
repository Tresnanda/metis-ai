import {
  createContext,
  type HTMLAttributes,
  type ReactNode,
  useContext,
  useMemo,
  useState,
} from 'react'
import { cn } from '../../lib/cn'

interface TabsContextValue {
  value: string
  setValue: (value: string) => void
}

const TabsContext = createContext<TabsContextValue | null>(null)

export function Tabs({
  value,
  defaultValue,
  onValueChange,
  className,
  children,
}: {
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  className?: string
  children: ReactNode
}) {
  const [internalValue, setInternalValue] = useState(defaultValue ?? '')
  const currentValue = value ?? internalValue

  const contextValue = useMemo<TabsContextValue>(
    () => ({
      value: currentValue,
      setValue: (nextValue: string) => {
        setInternalValue(nextValue)
        onValueChange?.(nextValue)
      },
    }),
    [currentValue, onValueChange],
  )

  return (
    <TabsContext.Provider value={contextValue}>
      <div className={cn('ui-tabs', className)}>{children}</div>
    </TabsContext.Provider>
  )
}

export function TabsList({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('ui-tabs__list', className)} {...props} />
}

export function TabsTrigger({
  className,
  value,
  children,
}: HTMLAttributes<HTMLButtonElement> & { value: string }) {
  const context = useContext(TabsContext)
  const active = context?.value === value

  return (
    <button
      className={cn('ui-tabs__trigger', active && 'ui-tabs__trigger--active', className)}
      type="button"
      onClick={() => context?.setValue(value)}
    >
      {children}
    </button>
  )
}

export function TabsContent({
  className,
  value,
  children,
}: HTMLAttributes<HTMLDivElement> & { value: string }) {
  const context = useContext(TabsContext)

  if (context?.value !== value) {
    return null
  }

  return (
    <div className={cn('ui-tabs__content', className)}>
      {children}
    </div>
  )
}

