import { useCallback, useRef, type ReactNode } from "react"
import { useVirtualizer } from "@tanstack/react-virtual"
import { cn } from "@/lib/utils"

interface VirtualRowsProps<T extends { id: string | number }> {
  rows: T[]
  estimatedHeight: number
  className: string
  children: (row: T, index: number) => ReactNode
}

export function VirtualRows<T extends { id: string | number }>({
  rows,
  estimatedHeight,
  className,
  children,
}: VirtualRowsProps<T>) {
  const viewport = useRef<HTMLDivElement>(null)
  const getItemKey = useCallback((index: number) => rows[index].id, [rows])
  // eslint-disable-next-line react-hooks/incompatible-library -- Scroll measurements must stay live.
  const virtual = useVirtualizer({
    count: rows.length,
    getScrollElement: () => viewport.current,
    estimateSize: () => estimatedHeight,
    getItemKey,
    overscan: 6,
  })
  return (
    <div ref={viewport} className={cn("overflow-y-auto", className)}>
      <div
        className="relative w-full"
        style={{ height: virtual.getTotalSize() }}
      >
        {virtual.getVirtualItems().map((item) => (
          <div
            key={item.key}
            data-index={item.index}
            ref={virtual.measureElement}
            className="absolute top-0 left-0 w-full"
            style={{ transform: `translateY(${item.start}px)` }}
          >
            {children(rows[item.index], item.index)}
          </div>
        ))}
      </div>
    </div>
  )
}
