'use client';

import {
  Children,
  forwardRef,
  isValidElement,
  useEffect,
  useId,
  useMemo,
  useCallback,
  useRef,
  useState,
  type ChangeEvent,
  type UIEvent,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface AutocompleteSelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface AutocompleteSelectAsyncLoadParams {
  search: string;
  page: number;
}

export interface AutocompleteSelectAsyncLoadResult {
  options: AutocompleteSelectOption[];
  hasMore: boolean;
}

export interface AutocompleteSelectAsyncLoadConfig {
  load: (params: AutocompleteSelectAsyncLoadParams) => Promise<AutocompleteSelectAsyncLoadResult>;
  debounceMs?: number;
}

export interface AutocompleteSelectProps
  extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'onChange' | 'children'> {
  label?: string;
  error?: string;
  options?: AutocompleteSelectOption[];
  placeholder?: string;
  children?: ReactNode;
  emptyMessage?: string;
  loadingMessage?: string;
  asyncLoad?: AutocompleteSelectAsyncLoadConfig;
  onChange?: (event: ChangeEvent<HTMLSelectElement>) => void;
}

function optionsFromChildren(children: ReactNode): AutocompleteSelectOption[] {
  const options: AutocompleteSelectOption[] = [];
  Children.forEach(children, (child) => {
    if (isValidElement(child) && child.type === 'option') {
      const props = child.props as {
        value?: string | number;
        disabled?: boolean;
        children?: ReactNode;
      };
      options.push({
        value: String(props.value ?? ''),
        label: String(props.children ?? ''),
        disabled: props.disabled,
      });
    }
  });
  return options;
}

function createChangeEvent(value: string): ChangeEvent<HTMLSelectElement> {
  return {
    target: { value } as HTMLSelectElement,
    currentTarget: { value } as HTMLSelectElement,
  } as ChangeEvent<HTMLSelectElement>;
}

export const AutocompleteSelect = forwardRef<HTMLInputElement, AutocompleteSelectProps>(
  (
    {
      label,
      error,
      options: optionsProp,
      placeholder,
      className,
      id,
      children,
      value,
      disabled,
      onChange,
      emptyMessage = 'Tidak ada hasil',
      loadingMessage = 'Memuat…',
      asyncLoad,
      ...props
    },
    ref,
  ) => {
    const generatedId = useId();
    const inputId = id || label?.toLowerCase().replace(/\s+/g, '-') || generatedId;
    const listboxId = `${inputId}-listbox`;
    const isAsync = Boolean(asyncLoad);

    const staticOptions = useMemo(
      () => optionsProp ?? optionsFromChildren(children),
      [optionsProp, children],
    );

    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [highlightedIndex, setHighlightedIndex] = useState(0);
    const [asyncOptions, setAsyncOptions] = useState<AutocompleteSelectOption[]>([]);
    const [asyncPage, setAsyncPage] = useState(1);
    const [asyncHasMore, setAsyncHasMore] = useState(false);
    const [asyncLoading, setAsyncLoading] = useState(false);
    const [asyncLoadingMore, setAsyncLoadingMore] = useState(false);
    const [pinnedOption, setPinnedOption] = useState<AutocompleteSelectOption | null>(null);
    const rootRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const fetchGenerationRef = useRef(0);
    const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const allOptions = isAsync ? asyncOptions : staticOptions;

    const selectedOption =
      pinnedOption?.value === String(value ?? '')
        ? pinnedOption
        : allOptions.find((option) => option.value === String(value ?? '')) ??
          staticOptions.find((option) => option.value === String(value ?? ''));
    const displayValue = open ? query : (selectedOption?.label ?? '');

    const filteredOptions = useMemo(() => {
      if (isAsync) return asyncOptions;
      const q = query.trim().toLowerCase();
      if (!q) return staticOptions;
      return staticOptions.filter((option) => option.label.toLowerCase().includes(q));
    }, [isAsync, asyncOptions, staticOptions, query]);

    const runAsyncLoad = useCallback(
      async (search: string, page: number, append: boolean) => {
        if (!asyncLoad) return;
        const generation = ++fetchGenerationRef.current;
        if (append) setAsyncLoadingMore(true);
        else setAsyncLoading(true);

        try {
          const result = await asyncLoad.load({ search, page });
          if (generation !== fetchGenerationRef.current) return;

          setAsyncOptions((prev) => {
            const merged = append ? [...prev, ...result.options] : result.options;
            const seen = new Set<string>();
            return merged.filter((option) => {
              if (seen.has(option.value)) return false;
              seen.add(option.value);
              return true;
            });
          });
          setAsyncPage(page);
          setAsyncHasMore(result.hasMore);
        } catch {
          if (generation !== fetchGenerationRef.current) return;
          if (!append) setAsyncOptions([]);
          setAsyncHasMore(false);
        } finally {
          if (generation === fetchGenerationRef.current) {
            setAsyncLoading(false);
            setAsyncLoadingMore(false);
          }
        }
      },
      [asyncLoad],
    );

    useEffect(() => {
      if (!isAsync || !open) return;

      if (debounceRef.current) clearTimeout(debounceRef.current);
      const debounceMs = asyncLoad?.debounceMs ?? 300;

      debounceRef.current = setTimeout(() => {
        void runAsyncLoad(query.trim(), 1, false);
      }, debounceMs);

      return () => {
        if (debounceRef.current) clearTimeout(debounceRef.current);
      };
    }, [isAsync, open, query, asyncLoad?.debounceMs, runAsyncLoad]);

    useEffect(() => {
      if (!value) {
        setPinnedOption(null);
        return;
      }
      const match =
        asyncOptions.find((option) => option.value === String(value)) ??
        staticOptions.find((option) => option.value === String(value));
      if (match) setPinnedOption(match);
    }, [value, asyncOptions, staticOptions]);

    useEffect(() => {
      if (!open) return;
      setHighlightedIndex(0);
    }, [open, query, filteredOptions.length]);

    useEffect(() => {
      const handlePointerDown = (event: MouseEvent) => {
        if (!rootRef.current?.contains(event.target as Node)) {
          setOpen(false);
          setQuery('');
        }
      };
      document.addEventListener('mousedown', handlePointerDown);
      return () => document.removeEventListener('mousedown', handlePointerDown);
    }, []);

    const commitSelection = (option: AutocompleteSelectOption) => {
      if (option.disabled) return;
      setPinnedOption(option);
      onChange?.(createChangeEvent(option.value));
      setOpen(false);
      setQuery('');
      inputRef.current?.blur();
    };

    const loadNextPage = useCallback(() => {
      if (!isAsync || !asyncHasMore || asyncLoading || asyncLoadingMore) return;
      void runAsyncLoad(query.trim(), asyncPage + 1, true);
    }, [
      isAsync,
      asyncHasMore,
      asyncLoading,
      asyncLoadingMore,
      query,
      asyncPage,
      runAsyncLoad,
    ]);

    const handleListScroll = (event: UIEvent<HTMLUListElement>) => {
      if (!isAsync) return;
      const element = event.currentTarget;
      const nearBottom = element.scrollHeight - element.scrollTop - element.clientHeight < 48;
      if (nearBottom) loadNextPage();
    };

    const openDropdown = () => {
      if (disabled) return;
      setOpen(true);
      setQuery('');
      requestAnimationFrame(() => inputRef.current?.select());
    };

    const handleInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
      if (disabled) return;

      if (event.key === 'ArrowDown') {
        event.preventDefault();
        if (!open) {
          openDropdown();
          return;
        }
        setHighlightedIndex((index) =>
          Math.min(index + 1, Math.max(filteredOptions.length - 1, 0)),
        );
        return;
      }

      if (event.key === 'ArrowUp') {
        event.preventDefault();
        if (!open) {
          openDropdown();
          return;
        }
        setHighlightedIndex((index) => Math.max(index - 1, 0));
        return;
      }

      if (event.key === 'Enter') {
        if (!open) {
          openDropdown();
          return;
        }
        event.preventDefault();
        const option = filteredOptions[highlightedIndex];
        if (option) commitSelection(option);
        return;
      }

      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        setQuery('');
        return;
      }

      if (!open) openDropdown();
    };

    const setRefs = (node: HTMLInputElement | null) => {
      inputRef.current = node;
      if (typeof ref === 'function') ref(node);
      else if (ref) ref.current = node;
    };

    return (
      <div className="w-full" ref={rootRef}>
        {label && (
          <label htmlFor={inputId} className="block text-sm font-medium text-warm-700 mb-1.5">
            {label}
          </label>
        )}
        <div className="relative">
          <input
            {...(props as InputHTMLAttributes<HTMLInputElement>)}
            ref={setRefs}
            id={inputId}
            type="text"
            role="combobox"
            aria-expanded={open}
            aria-controls={listboxId}
            aria-autocomplete="list"
            autoComplete="off"
            disabled={disabled}
            value={displayValue}
            placeholder={placeholder}
            className={cn(
              'flex h-11 sm:h-10 w-full rounded-lg border bg-white px-3.5 py-2 pr-10 text-sm text-warm-900',
              'focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500',
              'disabled:cursor-not-allowed disabled:opacity-50',
              'transition-colors duration-150',
              error ? 'border-red-400' : 'border-warm-300',
              className,
            )}
            onFocus={openDropdown}
            onClick={openDropdown}
            data-value={String(value ?? '')}
            onChange={(event) => {
              const raw = event.target.value;
              if (raw === '') {
                onChange?.(createChangeEvent(''));
                setOpen(false);
                setQuery('');
                return;
              }
              const matched = [...staticOptions, ...asyncOptions].find((option) => option.value === raw);
              if (matched) {
                commitSelection(matched);
                return;
              }
              setOpen(true);
              setQuery(raw);
            }}
            onKeyDown={handleInputKeyDown}
          />
          <button
            type="button"
            tabIndex={-1}
            disabled={disabled}
            className="absolute inset-y-0 right-0 flex items-center px-3 text-warm-500"
            onClick={() => {
              if (open) {
                setOpen(false);
                setQuery('');
              } else {
                openDropdown();
                inputRef.current?.focus();
              }
            }}
            aria-label="Buka daftar pilihan"
          >
            <ChevronDown className={cn('h-4 w-4 transition-transform', open && 'rotate-180')} />
          </button>

          {open && (
            <ul
              id={listboxId}
              role="listbox"
              onScroll={handleListScroll}
              className="absolute z-50 mt-1 max-h-60 w-full overflow-auto rounded-lg border border-warm-200 bg-white py-1 shadow-lg"
            >
              {asyncLoading && filteredOptions.length === 0 ? (
                <li className="px-3 py-2 text-sm text-warm-500">{loadingMessage}</li>
              ) : filteredOptions.length === 0 ? (
                <li className="px-3 py-2 text-sm text-warm-500">{emptyMessage}</li>
              ) : (
                <>
                  {filteredOptions.map((option, index) => (
                    <li
                      key={`${option.value}-${index}`}
                      role="option"
                      data-value={option.value}
                      aria-selected={option.value === String(value ?? '')}
                      className={cn(
                        'cursor-pointer px-3 py-2 text-sm text-warm-900',
                        option.disabled && 'cursor-not-allowed opacity-50',
                        index === highlightedIndex && 'bg-primary-50 text-primary-900',
                        option.value === String(value ?? '') && 'font-medium',
                      )}
                      onMouseEnter={() => setHighlightedIndex(index)}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => commitSelection(option)}
                    >
                      {option.label}
                    </li>
                  ))}
                  {isAsync && (asyncLoadingMore || (asyncLoading && filteredOptions.length > 0)) && (
                    <li className="px-3 py-2 text-sm text-warm-500">{loadingMessage}</li>
                  )}
                </>
              )}
            </ul>
          )}
        </div>
        {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
      </div>
    );
  },
);

AutocompleteSelect.displayName = 'AutocompleteSelect';
