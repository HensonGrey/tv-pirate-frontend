import { Menu } from '@vidstack/react';
import {
    DefaultMenuButton,
    DefaultMenuRadioGroup,
    DefaultMenuSection,
    useDefaultLayoutContext,
} from '@vidstack/react/player/layouts/default';
import type { StreamSourceDto } from '@/api/stream';

interface SourceMenuProps {
    sources: StreamSourceDto[];
    current: StreamSourceDto;
    /** Every enabled provider, best quality first; the current one is left out of the list. */
    providers: string[];
    onPickSource: (proxyUrl: string) => void;
    onPickProvider: (provider: string) => void;
}

/** The "Source" submenu in the player's settings: the current provider's qualities,
 * then the other providers. A provider is only resolved once it's picked. Built from
 * vidstack's own menu parts so it looks like the built-in Quality/Speed menus. */
export default function SourceMenu({
    sources,
    current,
    providers,
    onPickSource,
    onPickProvider,
}: SourceMenuProps) {
    const { icons: Icons } = useDefaultLayoutContext();
    const others = providers.filter((p) => p !== current.provider);
    return (
        <Menu.Root className="vds-menu">
            <DefaultMenuButton
                label="Source"
                hint={`${current.quality} · ${current.provider}`}
                Icon={Icons.Menu.QualityUp}
            />
            <Menu.Items className="vds-menu-items">
                <DefaultMenuSection label={current.provider}>
                    <DefaultMenuRadioGroup
                        value={current.proxyUrl}
                        options={qualityOptions(sources)}
                        onChange={onPickSource}
                    />
                </DefaultMenuSection>
                {others.length > 0 && (
                    <DefaultMenuSection label="Other providers">
                        <DefaultMenuRadioGroup
                            value=""
                            options={others.map((p) => ({ label: p, value: p }))}
                            onChange={onPickProvider}
                        />
                    </DefaultMenuSection>
                )}
            </Menu.Items>
        </Menu.Root>
    );
}

/** Tallest first; repeated labels (same quality, another language or mirror) get a number. */
function qualityOptions(sources: StreamSourceDto[]) {
    const height = (q: string) => (/^\d+p$/.test(q) ? parseInt(q, 10) : 0);
    const seen = new Map<string, number>();
    return [...sources]
        .sort((a, b) => height(b.quality) - height(a.quality))
        .map((s) => {
            const n = (seen.get(s.quality) ?? 0) + 1;
            seen.set(s.quality, n);
            return { label: n > 1 ? `${s.quality} (${n})` : s.quality, value: s.proxyUrl };
        });
}
