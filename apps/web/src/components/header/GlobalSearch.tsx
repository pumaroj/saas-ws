"use client";

import {
  searchInbox,
  type SearchHit,
  type SearchResult,
} from "@/lib/search/queries";
import { useRouter } from "next/navigation";
import React, {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
} from "react";

function HitRow({
  hit,
  active,
  onPick,
}: {
  hit: SearchHit;
  active: boolean;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onPick}
      className={`flex w-full flex-col gap-0.5 rounded-lg px-3 py-2 text-left ${
        active
          ? "bg-brand-50 dark:bg-brand-500/15"
          : "hover:bg-gray-50 dark:hover:bg-white/5"
      }`}
    >
      <span className="flex items-center gap-2 text-sm font-medium text-gray-800 dark:text-white/90">
        <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-gray-500 dark:bg-white/10 dark:text-gray-400">
          {hit.kind === "contact" ? "Contacto" : "Chat"}
        </span>
        <span className="truncate">{hit.title}</span>
      </span>
      <span className="truncate pl-[52px] text-xs text-gray-500 dark:text-gray-400">
        {hit.subtitle}
      </span>
    </button>
  );
}

type Props = {
  /** Compact variant for mobile header strip */
  className?: string;
};

export function GlobalSearch({ className }: Props) {
  const router = useRouter();
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<SearchResult | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const debounceRef = useRef<number | null>(null);

  const flatHits: SearchHit[] = [
    ...(result?.conversations ?? []),
    ...(result?.contacts ?? []),
  ];

  const runSearch = useCallback((value: string) => {
    startTransition(async () => {
      const data = await searchInbox(value);
      setResult(data);
      setActiveIndex(0);
      setOpen(true);
    });
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
      if (event.key === "Escape") {
        setOpen(false);
        inputRef.current?.blur();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  function onChange(value: string) {
    setQuery(value);
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    if (value.trim().length < 2) {
      setResult(null);
      setOpen(value.trim().length > 0);
      return;
    }
    debounceRef.current = window.setTimeout(() => runSearch(value), 220);
  }

  function go(hit: SearchHit) {
    setOpen(false);
    setQuery("");
    setResult(null);
    router.push(hit.href);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open || flatHits.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => (i + 1) % flatHits.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => (i - 1 + flatHits.length) % flatHits.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const hit = flatHits[activeIndex];
      if (hit) go(hit);
    }
  }

  const showPanel = open && query.trim().length >= 1;

  return (
    <div ref={wrapRef} className={`relative ${className ?? ""}`}>
      <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2">
        <svg
          className="fill-gray-500 dark:fill-gray-400"
          width="20"
          height="20"
          viewBox="0 0 20 20"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M3.04175 9.37363C3.04175 5.87693 5.87711 3.04199 9.37508 3.04199C12.8731 3.04199 15.7084 5.87693 15.7084 9.37363C15.7084 12.8703 12.8731 15.7053 9.37508 15.7053C5.87711 15.7053 3.04175 12.8703 3.04175 9.37363ZM9.37508 1.54199C5.04902 1.54199 1.54175 5.04817 1.54175 9.37363C1.54175 13.6991 5.04902 17.2053 9.37508 17.2053C11.2674 17.2053 13.003 16.5344 14.357 15.4176L17.177 18.238C17.4699 18.5309 17.9448 18.5309 18.2377 18.238C18.5306 17.9451 18.5306 17.4703 18.2377 17.1774L15.418 14.3573C16.5365 13.0033 17.2084 11.2669 17.2084 9.37363C17.2084 5.04817 13.7011 1.54199 9.37508 1.54199Z"
            fill=""
          />
        </svg>
      </span>
      <input
        ref={inputRef}
        type="search"
        value={query}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        role="combobox"
        aria-expanded={showPanel}
        aria-controls={listId}
        aria-autocomplete="list"
        placeholder="Buscar contacto o conversación…"
        className="shadow-theme-xs dark:bg-dark-900 h-11 w-full rounded-lg border border-gray-200 bg-transparent py-2.5 pr-14 pl-12 text-sm text-gray-800 placeholder:text-gray-400 focus:border-brand-300 focus:ring-brand-500/10 focus:ring-3 focus:outline-hidden dark:border-gray-800 dark:bg-white/[0.03] dark:text-white/90 dark:placeholder:text-white/30 dark:focus:border-brand-800 xl:w-[430px]"
      />
      <span className="absolute top-1/2 right-2.5 inline-flex -translate-y-1/2 items-center gap-0.5 rounded-lg border border-gray-200 bg-gray-50 px-[7px] py-[4.5px] text-xs tracking-[-0.2px] text-gray-500 dark:border-gray-800 dark:bg-white/[0.03] dark:text-gray-400">
        <span>⌘</span>
        <span>K</span>
      </span>

      {showPanel ? (
        <div
          id={listId}
          role="listbox"
          className="absolute top-[calc(100%+8px)] left-0 z-50 w-full min-w-[320px] overflow-hidden rounded-xl border border-gray-200 bg-white shadow-lg dark:border-gray-800 dark:bg-gray-900 xl:w-[430px]"
        >
          {query.trim().length < 2 ? (
            <p className="px-3 py-4 text-sm text-gray-400">
              Escribe al menos 2 caracteres…
            </p>
          ) : pending && !result ? (
            <p className="px-3 py-4 text-sm text-gray-400">Buscando…</p>
          ) : flatHits.length === 0 ? (
            <p className="px-3 py-4 text-sm text-gray-400">
              Sin resultados para «{query.trim()}»
            </p>
          ) : (
            <div className="max-h-80 overflow-y-auto p-1.5">
              {(result?.conversations.length ?? 0) > 0 ? (
                <p className="px-2 pt-1 pb-1 text-[10px] font-semibold tracking-wide text-gray-400 uppercase">
                  Conversaciones
                </p>
              ) : null}
              {result?.conversations.map((hit, i) => (
                <HitRow
                  key={hit.id}
                  hit={hit}
                  active={activeIndex === i}
                  onPick={() => go(hit)}
                />
              ))}
              {(result?.contacts.length ?? 0) > 0 ? (
                <p className="px-2 pt-2 pb-1 text-[10px] font-semibold tracking-wide text-gray-400 uppercase">
                  Contactos
                </p>
              ) : null}
              {result?.contacts.map((hit, i) => {
                const idx = (result?.conversations.length ?? 0) + i;
                return (
                  <HitRow
                    key={hit.id}
                    hit={hit}
                    active={activeIndex === idx}
                    onPick={() => go(hit)}
                  />
                );
              })}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
