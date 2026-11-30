'use client';

import { useActionState, useEffect, useId, useRef, useState } from 'react';
import { createBirdEntry, type FormState } from './actions';
import { tagOptions } from '../lib/schemas';
import { formatDateTimeLocal } from '../lib/time';

const initialState: FormState = { status: 'idle', message: '' };

type BirdSuggestion = {
  commonName: string;
  scientificName?: string;
  family?: string;
};

type TodayBird = { commonName: string; count: number };
type EntryFormProps = { initialTimestamp: string; timezone: string; todayBirds: TodayBird[] };

export default function EntryForm({ initialTimestamp, timezone, todayBirds }: EntryFormProps) {
  const [commonName, setCommonName] = useState('');
  const [suggestions, setSuggestions] = useState<BirdSuggestion[]>([]);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [searching, setSearching] = useState(false);
  const [suggestionError, setSuggestionError] = useState('');
  const [submittedName, setSubmittedName] = useState('');
  const [countEdited, setCountEdited] = useState(false);
  const [timestampEdited, setTimestampEdited] = useState(false);
  const [timestamp, setTimestamp] = useState(initialTimestamp);
  const [todayBirdsOpen, setTodayBirdsOpen] = useState(false);
  const comboboxRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const todayBirdsButtonRef = useRef<HTMLButtonElement>(null);
  const drawerCloseRef = useRef<HTMLButtonElement>(null);
  const drawerWasOpen = useRef(false);
  const restoreDrawerFocus = useRef(true);
  const timestampRefreshed = useRef(false);
  const inputId = useId();
  const listboxId = inputId + '-suggestions';
  const countId = inputId + '-count';
  const timestampId = inputId + '-timestamp';
  const photoUrlId = inputId + '-photo-url';
  const [state, formAction, pending] = useActionState(
    async (previousState: FormState, formData: FormData) => {
      setSubmittedName(String(formData.get('commonName') || ''));
      setCountEdited(false);
      setTimestampEdited(false);
      const result = await createBirdEntry(previousState, formData);
      if (result.status === 'success') {
        formRef.current?.reset();
        setCommonName('');
        setTimestamp(formatDateTimeLocal(new Date(), timezone));
        timestampRefreshed.current = false;
        setSuggestions([]);
        setSuggestionsOpen(false);
        setSubmittedName('');
      }
      return result;
    },
    initialState,
  );

  function refreshTimestampOnInteraction() {
    if (!timestampRefreshed.current) {
      setTimestamp(formatDateTimeLocal(new Date(), timezone));
      timestampRefreshed.current = true;
    }
  }
  const displayedCommonNameError =
    state.errors?.commonName?.[0] && commonName === submittedName
      ? state.errors.commonName[0]
      : undefined;
  const displayedCountError = countEdited ? undefined : state.errors?.count?.[0];
  const displayedTimestampError = timestampEdited ? undefined : state.errors?.timestamp?.[0];

  useEffect(() => {
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!comboboxRef.current?.contains(event.target as Node)) {
        setSuggestionsOpen(false);
      }
    };
    document.addEventListener('mousedown', closeOnOutsideClick);
    return () => document.removeEventListener('mousedown', closeOnOutsideClick);
  }, []);

  useEffect(() => {
    const query = commonName.trim();
    if (query.length < 2) {
      return;
    }
    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      try {
        const response = await fetch('/api/birds?q=' + encodeURIComponent(query), {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error('Suggestion request failed.');
        setSuggestions((await response.json()) as BirdSuggestion[]);
        setSuggestionError('');
        setHighlightedIndex(-1);
      } catch (error) {
        if ((error as Error).name !== 'AbortError') {
          setSuggestionError('Suggestions are unavailable right now.');
        }
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 250);
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [commonName]);

  useEffect(() => {
    if (!todayBirdsOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setTodayBirdsOpen(false);
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [todayBirdsOpen]);

  useEffect(() => {
    if (todayBirdsOpen) {
      drawerCloseRef.current?.focus();
    } else if (drawerWasOpen.current && restoreDrawerFocus.current) {
      todayBirdsButtonRef.current?.focus();
    }
    drawerWasOpen.current = todayBirdsOpen;
    restoreDrawerFocus.current = true;
  }, [todayBirdsOpen]);

  function chooseSuggestion(suggestion: BirdSuggestion) {
    setCommonName(suggestion.commonName);
    setSuggestions([]);
    setSuggestionsOpen(false);
    setHighlightedIndex(-1);
  }

  function addAnotherBird(name: string) {
    setCommonName(name);
    setSubmittedName('');
    setSuggestions([]);
    setSuggestionsOpen(false);
    setSuggestionError('');
    setHighlightedIndex(-1);
    restoreDrawerFocus.current = false;
    window.requestAnimationFrame(() => inputRef.current?.focus());
  }

  return (
    <form ref={formRef} action={formAction} onFocusCapture={refreshTimestampOnInteraction} aria-busy={pending} className="flex w-full max-w-xl flex-col gap-5">
      <div ref={comboboxRef} className="relative">
        <label htmlFor={inputId} className="flex flex-col gap-2 text-sm font-medium">
          Common name
          <input
            ref={inputRef}
            id={inputId}
            type="text"
            name="commonName"
            value={commonName}
            role="combobox"
            aria-autocomplete="list"
            aria-required="true"
            aria-expanded={suggestionsOpen}
            aria-controls={suggestionsOpen && suggestions.length ? listboxId : undefined}
            aria-activedescendant={
              highlightedIndex >= 0 ? listboxId + '-' + highlightedIndex : undefined
            }
            aria-invalid={Boolean(displayedCommonNameError)}
            aria-describedby={displayedCommonNameError ? inputId + '-error' : undefined}
            onChange={(event) => {
              const value = event.target.value;
              setCommonName(value);
              setSuggestionsOpen(value.trim().length >= 2);
              setSuggestions([]);
              setSearching(value.trim().length >= 2);
              setSuggestionError('');
            }}
            disabled={pending}
            onKeyDown={(event) => {
              if (!suggestionsOpen || suggestions.length === 0) {
                if (event.key === 'ArrowDown' && commonName.trim().length >= 2) {
                  setSuggestionsOpen(true);
                }
                return;
              }
              if (event.key === 'ArrowDown') {
                event.preventDefault();
                setHighlightedIndex((index) => (index + 1) % suggestions.length);
              } else if (event.key === 'ArrowUp') {
                event.preventDefault();
                setHighlightedIndex((index) => (index <= 0 ? suggestions.length - 1 : index - 1));
              } else if (event.key === 'Enter' && highlightedIndex >= 0) {
                event.preventDefault();
                chooseSuggestion(suggestions[highlightedIndex]);
              } else if (event.key === 'Escape') {
                setSuggestionsOpen(false);
              }
            }}
            placeholder="Start typing a bird name"
            autoComplete="off"
            className="w-full rounded-lg border border-[#cfd9cf] bg-white px-3 py-2 font-normal outline-none transition focus:border-[#315b47] focus:ring-2 focus:ring-[#dce8dd]"
          />
        </label>
        {suggestionsOpen && commonName.trim().length >= 2 && (
          <div className="absolute left-0 right-0 top-full z-10 mt-1 overflow-hidden rounded-lg border border-[#cfd9cf] bg-white text-sm shadow-lg">
            {searching && <p className="px-3 py-2 text-[#718077]">Searching…</p>}
            {!searching && suggestions.length > 0 && (
              <ul id={listboxId} role="listbox" className="py-1">
                {suggestions.map((suggestion, index) => (
                <li key={suggestion.commonName}>
                    <button
                      id={listboxId + '-' + index}
                      role="option"
                      aria-selected={index === highlightedIndex}
                      type="button"
                      className="w-full px-3 py-2 text-left text-[#26352e] transition hover:bg-[#eef4ed] focus:bg-[#eef4ed] focus:outline-none"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => chooseSuggestion(suggestion)}
                    >
                      {suggestion.commonName}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {!searching && !suggestionError && suggestions.length === 0 && (
              <p className="px-3 py-2 text-[#718077]">No matching birds found.</p>
            )}
            {suggestionError && <p className="px-3 py-2 text-red-600">{suggestionError}</p>}
          </div>
        )}
        {displayedCommonNameError && (
          <p id={inputId + '-error'} className="mt-2 text-sm font-normal text-red-600">
            {displayedCommonNameError}
          </p>
        )}
      </div>

      <label htmlFor={countId} className="flex flex-col gap-2 text-sm font-medium">
        Number observed
        <input id={countId} type="number" name="count" min="1" step="1" defaultValue="1" required
          disabled={pending}
          onChange={() => setCountEdited(true)}
          aria-invalid={Boolean(displayedCountError)}
          aria-describedby={displayedCountError ? countId + '-error' : undefined}
          className="rounded-lg border border-[#cfd9cf] bg-white px-3 py-2 font-normal outline-none focus:border-[#315b47] focus:ring-2 focus:ring-[#dce8dd]" />
        {displayedCountError && <span id={countId + '-error'} className="text-sm font-normal text-red-600">{displayedCountError}</span>}
      </label>

      <label htmlFor={timestampId} className="flex flex-col gap-2 text-sm font-medium">
        Timestamp
        <input id={timestampId} type="datetime-local" name="timestamp" value={timestamp} required
          disabled={pending}
          onChange={(event) => {
            setTimestamp(event.target.value);
            setTimestampEdited(true);
            timestampRefreshed.current = true;
          }}
          aria-invalid={Boolean(displayedTimestampError)}
          aria-describedby={displayedTimestampError ? timestampId + '-error' : undefined}
          className="rounded-lg border border-[#cfd9cf] bg-white px-3 py-2 font-normal outline-none focus:border-[#315b47] focus:ring-2 focus:ring-[#dce8dd]" />
        {displayedTimestampError && <span id={timestampId + '-error'} className="text-sm font-normal text-red-600">{displayedTimestampError}</span>}
      </label>

      <label className="flex flex-col gap-2 text-sm font-medium">
        Field notes
        <textarea name="notes" rows={4} disabled={pending}
          className="rounded-lg border border-[#cfd9cf] bg-white px-3 py-2 font-normal outline-none focus:border-[#315b47] focus:ring-2 focus:ring-[#dce8dd]" />
      </label>

      <label htmlFor={photoUrlId} className="flex flex-col gap-2 text-sm font-medium">
        Photo URL <span className="font-normal text-[#718077]">(optional)</span>
        <input id={photoUrlId} type="url" name="photoUrl" placeholder="https://…" disabled={pending}
          className="rounded-lg border border-[#cfd9cf] bg-white px-3 py-2 font-normal outline-none focus:border-[#315b47] focus:ring-2 focus:ring-[#dce8dd]" />
        {state.errors?.photoUrl?.[0] && <span className="text-sm font-normal text-red-600">{state.errors.photoUrl[0]}</span>}
      </label>

      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium">Tags</legend>
        <div className="flex flex-wrap gap-2">
          {tagOptions.map((tag) => (
            <label key={tag} className="cursor-pointer">
              <input type="checkbox" name="tags" value={tag} disabled={pending} className="peer sr-only" />
              <span className="inline-block rounded-full border border-[#cfd9cf] px-3 py-1.5 text-xs text-[#53635a] transition peer-checked:border-[#315b47] peer-checked:bg-[#eef4ed] peer-checked:text-[#315b47] peer-focus-visible:ring-2 peer-focus-visible:ring-[#dce8dd]">
                {tag}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <p aria-live="polite" role={state.status === 'error' ? 'alert' : 'status'}
        className={state.status === 'error' ? 'text-sm text-red-600' : 'text-sm text-[#718077]'}>
        {state.message}
      </p>
      <button type="submit" disabled={pending}
        className="rounded-lg bg-[#315b47] px-4 py-3 font-medium text-white transition hover:bg-[#264936] disabled:cursor-not-allowed disabled:opacity-50">
        {pending ? 'Saving…' : 'Save bird entry'}
      </button>

      <button
        type="button"
        aria-expanded={todayBirdsOpen}
        ref={todayBirdsButtonRef}
        aria-controls="today-birds-drawer"
        onClick={() => setTodayBirdsOpen((open) => !open)}
        className="inline-flex self-start items-center gap-2 rounded-xl border-2 border-[#9fbea5] bg-[#f5f7f1] px-4 py-2.5 text-sm font-semibold text-[#315b47] shadow-sm transition hover:bg-[#eef4ed] focus:outline-none focus:ring-2 focus:ring-[#9fbea5] focus:ring-offset-2"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
          <path d="M4 19V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v14" />
          <path d="M4 19c0-1.1.9-2 2-2h14" />
          <path d="M8 7h8M8 11h6" />
        </svg>
        Today&apos;s birds
        {todayBirds.length > 0 && <span className="rounded-full bg-[#7fa287] px-2 py-0.5 text-xs text-white">{todayBirds.length}</span>}
      </button>

      <div
        className={
          'fixed inset-y-0 right-0 z-30 w-full max-w-sm transition-transform duration-300 ' +
          (todayBirdsOpen ? 'translate-x-0' : 'pointer-events-none translate-x-full')
        }
        inert={!todayBirdsOpen}
      >
          <aside
            id="today-birds-drawer"
            aria-label="Birds seen today"
            aria-hidden={!todayBirdsOpen}
            className="flex h-full w-full flex-col border-l border-[#ded5c5] bg-[#fffdf8] p-6 shadow-[-12px_0_35px_rgba(93,72,43,0.12)]"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#6f8b77]">
                  Field notes
                </p>
                <h2 className="mt-2 font-display text-3xl text-[#203c2d]">Today&apos;s birds</h2>
              </div>
              <button
                ref={drawerCloseRef}
                type="button"
                aria-label="Close today's birds"
                onClick={() => setTodayBirdsOpen(false)}
                className="rounded-full px-2 py-1 text-2xl leading-none text-[#718077] transition hover:bg-[#eef4ed] hover:text-[#315b47]"
              >
                ×
              </button>
            </div>
            {todayBirds.length ? (
              <ul className="mt-6 divide-y divide-[#eef0ea] overflow-y-auto rounded-lg border border-[#e4e8df] bg-white">
                {todayBirds.map((bird) => (
                  <li key={bird.commonName} className="flex items-center justify-between gap-4 px-3 py-3 text-sm">
                    <span>
                      <span className="font-medium text-[#315b47]">{bird.commonName}</span>
                      <span className="ml-2 text-[#718077]">{bird.count} observed</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => addAnotherBird(bird.commonName)}
                      className="shrink-0 rounded-full border border-[#cfd9cf] px-3 py-1.5 text-xs font-medium text-[#315b47] transition hover:bg-[#eef4ed]"
                    >
                      Add another
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-6 text-sm text-[#718077]">No birds recorded today.</p>
            )}
          </aside>
        </div>
    </form>
  );
}
