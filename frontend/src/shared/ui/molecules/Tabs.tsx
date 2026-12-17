"use client";

import {
  createContext,
  useCallback,
  useContext,
  useId,
  useMemo,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { cn } from "@shared/lib/cn";
import "./molecules.css";

export type TabsVariant = "underline" | "pill";

interface TabsContextValue {
  readonly activeValue: string;
  readonly variant: TabsVariant;
  readonly selectTab: (nextValue: string) => void;
  readonly getTabId: (value: string) => string;
  readonly getPanelId: (value: string) => string;
}

const TabsContext = createContext<TabsContextValue | null>(null);

function useTabsContext(): TabsContextValue {
  const context = useContext(TabsContext);
  if (!context) {
    throw new Error(
      "Los subcomponentes de Tabs deben utilizarse dentro de <Tabs>.",
    );
  }
  return context;
}

function sanitizeTabIdSegment(value: string): string {
  const normalized = value
    .trim()
    .toLowerCase()
    .replaceAll(/[^a-z0-9_-]+/g, "-");
  return normalized.length > 0 ? normalized : "item";
}

function isEnabledTabButton(element: Element): element is HTMLButtonElement {
  return element instanceof HTMLButtonElement && !element.disabled;
}

export interface TabsProps {
  readonly value?: string;
  readonly defaultValue?: string;
  readonly onValueChange?: (nextValue: string) => void;
  readonly variant?: TabsVariant;
  readonly className?: string;
  readonly children: ReactNode;
}

export function Tabs({
  value: controlledValue,
  defaultValue = "",
  onValueChange,
  variant = "underline",
  className,
  children,
}: Readonly<TabsProps>) {
  const baseId = useId();
  const [uncontrolledValue, setUncontrolledValue] =
    useState<string>(defaultValue);

  const isControlled = controlledValue !== undefined;
  const activeValue = isControlled ? controlledValue : uncontrolledValue;

  const selectTab = useCallback(
    (nextValue: string) => {
      if (!isControlled) {
        setUncontrolledValue(nextValue);
      }
      onValueChange?.(nextValue);
    },
    [isControlled, onValueChange],
  );

  const getTabId = useCallback(
    (tabValue: string) => `${baseId}-tab-${sanitizeTabIdSegment(tabValue)}`,
    [baseId],
  );

  const getPanelId = useCallback(
    (tabValue: string) => `${baseId}-panel-${sanitizeTabIdSegment(tabValue)}`,
    [baseId],
  );

  const contextValue = useMemo<TabsContextValue>(
    () => ({
      activeValue,
      variant,
      selectTab,
      getTabId,
      getPanelId,
    }),
    [activeValue, variant, selectTab, getTabId, getPanelId],
  );

  return (
    <TabsContext.Provider value={contextValue}>
      <div className={cn("bw-tabs", className)}>{children}</div>
    </TabsContext.Provider>
  );
}

export interface TabListProps {
  readonly ariaLabel: string;
  readonly className?: string;
  readonly children: ReactNode;
}

export function TabList({
  ariaLabel,
  className,
  children,
}: Readonly<TabListProps>) {
  const { variant } = useTabsContext();

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      aria-orientation="horizontal"
      className={cn("bw-tabs__list", `bw-tabs__list--${variant}`, className)}
    >
      {children}
    </div>
  );
}

export interface TabProps {
  readonly value: string;
  readonly disabled?: boolean;
  readonly className?: string;
  readonly children: ReactNode;
}

export function Tab({
  value,
  disabled = false,
  className,
  children,
}: Readonly<TabProps>) {
  const { activeValue, variant, selectTab, getTabId, getPanelId } =
    useTabsContext();
  const isSelected = activeValue === value;

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>): void {
    const navigationKeys = ["ArrowRight", "ArrowLeft", "Home", "End"];
    if (!navigationKeys.includes(event.key)) {
      return;
    }

    const tablist = event.currentTarget.closest('[role="tablist"]');
    if (!tablist) {
      return;
    }

    const enabledTabs = Array.from(
      tablist.querySelectorAll('[role="tab"]'),
    ).filter(isEnabledTabButton);

    if (enabledTabs.length === 0) {
      return;
    }

    const currentIndex = enabledTabs.indexOf(event.currentTarget);
    if (currentIndex === -1) {
      return;
    }

    event.preventDefault();

    let nextIndex = currentIndex;
    if (event.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % enabledTabs.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + enabledTabs.length) % enabledTabs.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = enabledTabs.length - 1;
    }

    const targetTab = enabledTabs[nextIndex];
    if (!targetTab) {
      return;
    }

    targetTab.focus();
    const targetValue = targetTab.dataset.tabValue;
    if (targetValue !== undefined) {
      selectTab(targetValue);
    }
  }

  return (
    <button
      id={getTabId(value)}
      type="button"
      role="tab"
      aria-selected={isSelected}
      aria-controls={getPanelId(value)}
      tabIndex={isSelected ? 0 : -1}
      disabled={disabled}
      data-tab-value={value}
      className={cn(
        "bw-tabs__tab",
        `bw-tabs__tab--${variant}`,
        isSelected && "bw-tabs__tab--active",
        className,
      )}
      onClick={() => {
        if (!disabled) {
          selectTab(value);
        }
      }}
      onKeyDown={handleKeyDown}
    >
      {children}
    </button>
  );
}

export interface TabPanelProps {
  readonly value: string;
  readonly keepMounted?: boolean;
  readonly className?: string;
  readonly children: ReactNode;
}

export function TabPanel({
  value,
  keepMounted = false,
  className,
  children,
}: Readonly<TabPanelProps>) {
  const { activeValue, getTabId, getPanelId } = useTabsContext();
  const isSelected = activeValue === value;

  return (
    <div
      id={getPanelId(value)}
      role="tabpanel"
      aria-labelledby={getTabId(value)}
      tabIndex={0}
      hidden={!isSelected}
      className={cn("bw-tabs__panel", className)}
    >
      {isSelected || keepMounted ? children : null}
    </div>
  );
}
