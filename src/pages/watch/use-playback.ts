import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { fetchSources, fetchStreamProviders, type StreamSourceDto } from '@/api/stream';
import { formatWait, getErrorMessage, retryAfterMs } from '@/lib/apiError';
import { autoRetryWait, type WatchSelection } from './watch-selection';

/** Resolve-on-play: browsing episodes costs no provider calls and no video buffering.
 * Nothing resolves until play() is called, and picking another episode drops back
 * to "not requested" by itself. The backend picks (and fails over between) providers;
 * switchProvider() only moves one to the front of its chain. */
export function usePlayback(selection: WatchSelection) {
    const { mediaType, tmdbId, season, episode } = selection;
    // Sticky for the page: a provider picked in the source menu stays first for the next episode.
    const [preferred, setPreferred] = useState<string | null>(null);
    const key = `${mediaType}|${tmdbId}|${season}|${episode}|${preferred ?? ''}`;

    const [requestedFor, setRequestedFor] = useState<string | null>(null);
    // Forgotten as soon as the selection moves, so coming back to it (a pick, or the page
    // following another device) shows Play again instead of restarting the old stream.
    if (requestedFor !== null && requestedFor !== key) setRequestedFor(null);
    const requested = requestedFor === key;
    // Kept with the selection they were resolved for, so a stale result never reaches
    // the player — or credits its position to a newly picked episode.
    const [resolved, setResolved] = useState<{ key: string; sources: StreamSourceDto[] } | null>(
        null,
    );
    // Bumping this re-runs the resolve after a 429's wait.
    const [retry, setRetry] = useState(0);
    const attempts = useRef({ selection: '', count: 0 });

    // The source menu's provider list; without it the menu just offers the current provider.
    const [providers, setProviders] = useState<string[]>([]);
    useEffect(() => {
        fetchStreamProviders()
            .then(setProviders)
            .catch(() => {});
    }, []);

    // Cancelled runs stay silent — that's what keeps a fast chip-flip from spamming toasts.
    useEffect(() => {
        if (!requested) return;
        let cancelled = false;
        let retryTimer: ReturnType<typeof setTimeout> | undefined;
        fetchSources(mediaType, tmdbId, season, episode, preferred ?? undefined)
            .then((sources) => {
                if (cancelled) return;
                attempts.current = { selection: key, count: 0 };
                const answered = sources[0]?.provider;
                if (preferred && answered && answered !== preferred) {
                    toast.info(`${preferred} has nothing for this — playing from ${answered}`);
                }
                setResolved({ key, sources });
            })
            .catch((error) => {
                if (cancelled) return;
                const wait = autoRetryWait(error, attempts.current, key);
                if (wait !== null) {
                    // One toast id: each retry replaces the last toast instead of stacking.
                    toast.error(`Too many requests — retrying in ${formatWait(wait)}`, {
                        id: 'resolve-retry',
                    });
                    retryTimer = setTimeout(() => setRetry((n) => n + 1), wait);
                    return; // still "resolving" until the retry lands
                }
                const tooMany = retryAfterMs(error);
                toast.error(
                    tooMany === null
                        ? getErrorMessage(error, 'Could not resolve sources')
                        : `Too many requests — try again in ${formatWait(tooMany)}`,
                    { id: 'resolve-retry' },
                );
                setRequestedFor(null); // back to the Play button, so it can be pressed again
            });
        return () => {
            cancelled = true;
            clearTimeout(retryTimer);
        };
    }, [mediaType, tmdbId, season, episode, preferred, key, requested, retry]);

    const sources = requested && resolved?.key === key ? resolved.sources : null;

    function play() {
        setResolved(null); // a new press resolves fresh tickets, never replays old ones
        setRequestedFor(key);
    }

    /** Re-resolve with this provider first; the player remounts and resumes where it was. */
    function switchProvider(provider: string) {
        setPreferred(provider);
        setResolved(null);
        setRequestedFor(`${mediaType}|${tmdbId}|${season}|${episode}|${provider}`);
    }

    return {
        requested,
        resolving: requested && sources === null,
        sources,
        providers,
        play,
        switchProvider,
    };
}
