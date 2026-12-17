/** The stream API — backend-selected providers, resolve-on-play. The player
 * only ever sees proxied capability tokens, never a real upstream URL. */

import { client, API_BASE } from './client';
import type { MediaType } from './tmdb';

/** One playable source: the quality label, the format the player must
 * expect, and the proxied playback URL (relative — see absoluteProxyUrl). */
export interface StreamSourceDto {
    provider: string;
    quality: string;
    format: 'mp4' | 'hls';
    proxyUrl: string;
}

/** Enabled providers in the backend's failover order (best quality first). */
export async function fetchStreamProviders(): Promise<string[]> {
    const { data } = await client.get<string[]>('/api/stream/providers');
    return data;
}

/** Resolve one title (or one episode). The backend walks its provider chain and
 * returns the first working provider's sources; a failing provider is skipped.
 * `provider` only moves that one to the front of the chain, so each source says
 * which provider actually answered. Undefined params are skipped by axios. */
export async function fetchSources(
    type: MediaType,
    tmdbId: number,
    season?: number,
    episode?: number,
    provider?: string,
): Promise<StreamSourceDto[]> {
    const { data } = await client.get<StreamSourceDto[]>('/api/stream/sources', {
        params: { provider, type, tmdbId, season, episode },
    });
    return data;
}

/** The backend hands out relative proxy paths; a <video src> needs a full URL. */
export function absoluteProxyUrl(proxyUrl: string): string {
    return `${API_BASE}${proxyUrl}`;
}
