import { useState, type RefObject } from 'react';
import { LoaderCircle, Play } from 'lucide-react';
import type { MediaItem } from '@/api/tmdb';
import type { StreamSourceDto } from '@/api/stream';
import SourceMenu from './source-menu';
import VideoPlayer from './video-player';
import { usePlayback } from './use-playback';
import { useSubtitleCues } from './use-subtitle-cues';
import type { WatchSelection } from './watch-selection';

/** Pick the row to play without asking the user: the tallest numeric row wins;
 * "auto" rows only win when nothing numeric exists. */
function pickDefaultSource(sources: StreamSourceDto[]): StreamSourceDto | null {
    if (sources.length === 0) return null;
    const numeric = sources.filter((s) => /^\d+p$/.test(s.quality));
    if (numeric.length === 0) return sources[0];
    return numeric.reduce((best, s) =>
        parseInt(s.quality, 10) > parseInt(best.quality, 10) ? s : best,
    );
}

interface PlayerSectionProps {
    item: MediaItem;
    selection: WatchSelection;
    resumeTarget: number | null;
    onResumeConsumed: () => void;
    lastPositionRef: RefObject<number>;
    playingRef: RefObject<boolean>;
}

/** The black box on the page where the video goes. It decides what the box shows:
 *   1. the Play button (nothing is fetched until it's pressed),
 *   2. a spinner while the provider resolves the stream,
 *   3. "No playable sources" if the provider came back empty,
 *   4. the actual video, as a VideoPlayer, once there's a stream.
 * It runs the fetching (usePlayback, useSubtitleCues); VideoPlayer only plays. */
export default function PlayerSection({
    item,
    selection,
    resumeTarget,
    onResumeConsumed,
    lastPositionRef,
    playingRef,
}: PlayerSectionProps) {
    const playback = usePlayback(selection);
    const cues = useSubtitleCues(selection, playback.requested);

    // A pick from the source menu; once a new resolve replaces the sources it no longer
    // matches, so the default pick takes over again by itself.
    const [pickedUrl, setPickedUrl] = useState<string | null>(null);
    const sources = playback.sources ?? [];
    const source = sources.find((s) => s.proxyUrl === pickedUrl) ?? pickDefaultSource(sources);
    const episodeLabel =
        selection.season != null ? `S${selection.season}E${selection.episode}` : null;
    // The backdrop is wider than the poster — it fills the lg surface, which is taller than 16:9.
    const thumb = item.backdropUrl ?? item.posterUrl;

    // 16:9 below lg; from lg up the box is pinned to the viewport height, so it matches
    // the picker card and the video letterboxes inside it.
    return (
        <section aria-label="Player" className="relative lg:h-[calc(100dvh-230px)]">
            <div className="relative aspect-video overflow-hidden rounded-2xl bg-black shadow-xl shadow-black/20 ring-1 ring-border lg:absolute lg:inset-0 lg:aspect-auto dark:shadow-black/60">
                {source ? (
                    <VideoPlayer
                        key={source.proxyUrl}
                        source={source}
                        selection={selection}
                        title={`${item.title ?? 'Untitled'}${episodeLabel ? ` · ${episodeLabel}` : ''}`}
                        posterUrl={thumb}
                        cues={cues}
                        resumeTarget={resumeTarget}
                        onResumeConsumed={onResumeConsumed}
                        lastPositionRef={lastPositionRef}
                        playingRef={playingRef}
                        sourceMenu={
                            <SourceMenu
                                sources={sources}
                                current={source}
                                providers={playback.providers}
                                onPickSource={setPickedUrl}
                                onPickProvider={playback.switchProvider}
                            />
                        }
                    />
                ) : (
                    <div className="flex size-full flex-col items-center justify-center gap-3 text-muted-foreground">
                        {thumb && (
                            <img
                                src={thumb}
                                alt=""
                                className="absolute inset-0 size-full object-cover opacity-40 blur-sm"
                            />
                        )}
                        {!playback.requested ? (
                            <button
                                type="button"
                                onClick={playback.play}
                                // Fixed white, not theme tokens: this box is black in both themes.
                                className="group relative flex flex-col items-center gap-3 rounded-2xl p-4 text-white outline-none focus-visible:ring-3 focus-visible:ring-gold/60 disabled:pointer-events-none disabled:opacity-50"
                            >
                                <span className="grid size-20 place-items-center rounded-full bg-white text-black shadow-xl shadow-black/50 transition-colors group-hover:bg-gold">
                                    <Play
                                        aria-hidden
                                        className="size-9 translate-x-0.5 fill-current"
                                    />
                                </span>
                                <span className="text-sm font-semibold transition-colors group-hover:text-gold">
                                    {episodeLabel ? `Play ${episodeLabel}` : 'Play'}
                                </span>
                            </button>
                        ) : playback.resolving ? (
                            <>
                                <LoaderCircle
                                    aria-hidden
                                    className="relative size-12 animate-spin text-gold"
                                />
                                <p className="relative text-sm">Resolving sources…</p>
                            </>
                        ) : (
                            <>
                                <Play aria-hidden className="relative size-12" />
                                <p className="relative text-sm">No playable sources right now</p>
                            </>
                        )}
                    </div>
                )}
            </div>
        </section>
    );
}
