'use client';

import { useActionState, useEffect, useId, useRef, useState } from 'react';
import { createBirdEntry, type FormState } from './actions';

const initialState: FormState = { status: 'idle', message: '' };

type BirdSuggestion = {
  commonName: string;
  scientificName?: string;
  family?: string;
};

type EntryFormProps = { initialTimestamp: string };

export default function EntryForm({ initialTimestamp }: EntryFormProps) {
  const [commonName, setCommonName] = useState('');
  const [suggestions, setSuggestions] = useState<BirdSuggestion[]>([]);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [searching, setSearching] = useState(false);
  const [suggestionError, setSuggestionError] = useState('');
  const [submittedName, setSubmittedName] = useState('');
  const comboboxRef = useRef<HTMLDivElement>(null);
  const inputId = useId();
  const listboxId = inputId + '-suggestions';
  const [state, formAction, pending] = useActionState(
    async (previousState: FormState, formData: FormData) => {
      setSubmittedName(String(formData.get('commonName') || ''));
      const result = await createBirdEntry(previousState, formData);
      if (result.status === 'success') {
        setCommonName('');
        setSuggestions([]);
        setSuggestionsOpen(false);
        setSubmittedName('');
      }
      return result;
    },
    initialState,
  );
  const displayedCommonNameError =
    state.errors?.commonName?.[0] && commonName === submittedName
      ? state.errors.commonName[0]
      : undefined;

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

  function chooseSuggestion(suggestion: BirdSuggestion) {
    setCommonName(suggestion.commonName);
    setSuggestions([]);
    setSuggestionsOpen(false);
    setHighlightedIndex(-1);
  }

  return (
    <form action={formAction} className="flex w-full max-w-xl flex-col gap-5">
      <div ref={comboboxRef} className="relative">
        <label htmlFor={inputId} className="flex flex-col gap-2 text-sm font-medium">
          Common name
          <input
            id={inputId}
            type="text"
            name="commonName"
            value={commonName}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={suggestionsOpen}
            aria-controls={listboxId}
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
                  <li key={suggestion.commonName} id={listboxId + '-' + index} role="option" aria-selected={index === highlightedIndex}>
                    <button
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
              <p className="px-3 py-2 text-[#718077]">No matching local birds found.</p>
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

      <label className="flex flex-col gap-2 text-sm font-medium">
        Number observed
        <input type="number" name="count" min="1" step="1" defaultValue="1" required
          className="rounded-lg border border-[#cfd9cf] bg-white px-3 py-2 font-normal outline-none focus:border-[#315b47] focus:ring-2 focus:ring-[#dce8dd]" />
        {state.errors?.count?.[0] && <span className="text-sm font-normal text-red-600">{state.errors.count[0]}</span>}
      </label>

      <label className="flex flex-col gap-2 text-sm font-medium">
        Timestamp
        <input type="datetime-local" name="timestamp" defaultValue={initialTimestamp} required
          className="rounded-lg border border-[#cfd9cf] bg-white px-3 py-2 font-normal outline-none focus:border-[#315b47] focus:ring-2 focus:ring-[#dce8dd]" />
        {state.errors?.timestamp?.[0] && <span className="text-sm font-normal text-red-600">{state.errors.timestamp[0]}</span>}
      </label>

      <label className="flex flex-col gap-2 text-sm font-medium">
        Field notes
        <textarea name="notes" rows={4}
          className="rounded-lg border border-[#cfd9cf] bg-white px-3 py-2 font-normal outline-none focus:border-[#315b47] focus:ring-2 focus:ring-[#dce8dd]" />
      </label>

      <p aria-live="polite" role={state.status === 'error' ? 'alert' : 'status'}
        className={state.status === 'error' ? 'text-sm text-red-600' : 'text-sm text-[#718077]'}>
        {state.message}
      </p>
      <button type="submit" disabled={pending}
        className="rounded-lg bg-[#315b47] px-4 py-3 font-medium text-white transition hover:bg-[#264936] disabled:cursor-not-allowed disabled:opacity-50">
        {pending ? 'Saving…' : 'Save bird entry'}
      </button>
    </form>
  );
}
