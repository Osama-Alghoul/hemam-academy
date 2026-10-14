"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
} from "react";
import { useSearchParams } from "next/navigation";
import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

// URL sync (opt-in via `syncKey`): the active tab lives in `?<syncKey>=`, so
// it survives a refresh and can be shared as a link. Triggers register their
// values with the closest synced <Tabs> so a link naming a tab this viewer
// can't see (most tabs are permission-gated) falls back to `defaultValue`,
// and nested synced <Tabs> register their key so switching the outer tab
// also clears the inner tab's param.
interface TabsSyncContextValue {
  registerValue: (value: string) => () => void;
  registerChildKey: (key: string) => () => void;
}

const TabsSyncContext = createContext<TabsSyncContextValue | null>(null);

type TabsProps = TabsPrimitive.Root.Props & {
  /** Query param that mirrors the active tab, e.g. "tab". Omit for no sync (dialogs). */
  syncKey?: string;
};

function Tabs({ syncKey, ...props }: TabsProps) {
  if (syncKey) {
    return <SyncedTabs syncKey={syncKey} {...props} />;
  }
  // Reset the context so triggers of an unsynced <Tabs> nested inside a
  // synced one don't register with the outer one.
  return (
    <TabsSyncContext.Provider value={null}>
      <TabsRoot {...props} />
    </TabsSyncContext.Provider>
  );
}

function SyncedTabs({
  syncKey,
  defaultValue,
  onValueChange,
  ...props
}: TabsPrimitive.Root.Props & { syncKey: string }) {
  const searchParams = useSearchParams();
  const parent = useContext(TabsSyncContext);
  const values = useRef(new Set<string>());
  const childKeys = useRef(new Set<string>());

  const fallback = defaultValue == null ? undefined : String(defaultValue);
  const urlValue = searchParams.get(syncKey);
  const value = urlValue ?? fallback;

  const writeUrl = useCallback(
    (next: string | null) => {
      const params = new URLSearchParams(window.location.search);
      if (next === null || next === fallback) {
        params.delete(syncKey);
      } else {
        params.set(syncKey, next);
      }
      childKeys.current.forEach((key) => params.delete(key));
      const query = params.toString();
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`,
      );
    },
    [syncKey, fallback],
  );

  // Triggers register in their own (earlier-running) effects, so by now the
  // set holds every tab this viewer can actually see.
  useEffect(() => {
    if (urlValue !== null && !values.current.has(urlValue)) {
      writeUrl(null);
    }
  }, [urlValue, writeUrl]);

  useEffect(() => parent?.registerChildKey(syncKey), [parent, syncKey]);

  const context = useMemo<TabsSyncContextValue>(
    () => ({
      registerValue: (v) => {
        values.current.add(v);
        return () => values.current.delete(v);
      },
      registerChildKey: (key) => {
        childKeys.current.add(key);
        return () => childKeys.current.delete(key);
      },
    }),
    [],
  );

  return (
    <TabsSyncContext.Provider value={context}>
      <TabsRoot
        {...props}
        value={value}
        onValueChange={(next, details) => {
          writeUrl(String(next));
          onValueChange?.(next, details);
        }}
      />
    </TabsSyncContext.Provider>
  );
}

function TabsRoot({
  className,
  orientation = "horizontal",
  ...props
}: TabsPrimitive.Root.Props) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      data-orientation={orientation}
      className={cn(
        "group/tabs flex gap-2 data-horizontal:flex-col",
        className,
      )}
      {...props}
    />
  );
}

const tabsListVariants = cva(
  "group/tabs-list inline-flex w-fit items-center justify-center rounded-lg p-[3px] text-muted-foreground group-data-horizontal/tabs:h-8 group-data-vertical/tabs:h-fit group-data-vertical/tabs:flex-col data-[variant=line]:rounded-none",
  {
    variants: {
      variant: {
        default: "bg-muted",
        line: "gap-1 bg-transparent",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

function TabsList({
  className,
  variant = "default",
  ...props
}: TabsPrimitive.List.Props & VariantProps<typeof tabsListVariants>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      data-variant={variant}
      className={cn(tabsListVariants({ variant }), className)}
      {...props}
    />
  );
}

function TabsTrigger({ className, ...props }: TabsPrimitive.Tab.Props) {
  const sync = useContext(TabsSyncContext);
  const value = props.value == null ? null : String(props.value);
  useEffect(
    () => (sync && value !== null ? sync.registerValue(value) : undefined),
    [sync, value],
  );

  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      className={cn(
        "relative inline-flex h-[calc(100%-1px)] flex-1 items-center justify-center gap-1.5 rounded-md border border-transparent px-1.5 py-0.5 text-sm font-medium whitespace-nowrap text-foreground/60 transition-all group-data-vertical/tabs:w-full group-data-vertical/tabs:justify-start hover:text-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-1 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 has-data-[icon=inline-end]:pr-1 has-data-[icon=inline-start]:pl-1 aria-disabled:pointer-events-none aria-disabled:opacity-50 dark:text-muted-foreground dark:hover:text-foreground group-data-[variant=default]/tabs-list:data-active:shadow-sm group-data-[variant=line]/tabs-list:data-active:shadow-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        "group-data-[variant=line]/tabs-list:bg-transparent group-data-[variant=line]/tabs-list:data-active:bg-transparent dark:group-data-[variant=line]/tabs-list:data-active:border-transparent dark:group-data-[variant=line]/tabs-list:data-active:bg-transparent",
        "data-active:bg-background data-active:text-foreground dark:data-active:border-input dark:data-active:bg-input/30 dark:data-active:text-foreground",
        "after:absolute after:bg-foreground after:opacity-0 after:transition-opacity group-data-horizontal/tabs:after:inset-x-0 group-data-horizontal/tabs:after:-bottom-1.25 group-data-horizontal/tabs:after:h-0.5 group-data-vertical/tabs:after:inset-y-0 group-data-vertical/tabs:after:-right-1 group-data-vertical/tabs:after:w-0.5 group-data-[variant=line]/tabs-list:data-active:after:opacity-100",
        className,
      )}
      {...props}
    />
  );
}

function TabsContent({ className, ...props }: TabsPrimitive.Panel.Props) {
  return (
    <TabsPrimitive.Panel
      data-slot="tabs-content"
      className={cn("flex-1 text-sm outline-none", className)}
      {...props}
    />
  );
}

export { Tabs, TabsList, TabsTrigger, TabsContent, tabsListVariants };
