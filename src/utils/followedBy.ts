import { hasId, toId } from './ids';

/** People the viewer follows who also follow this user. */
export function mutualIds(viewerFollows: any, userFollowers: any): string[] {
    return (viewerFollows || [])
        .filter((id: any) => hasId(userFollowers || [], id))
        .map(toId);
}

/** Splits "Nazar, Ilona and 5 others": up to two people and how many more. */
export function followedByParts<T>(people: T[], total: number) {
    const named = people.slice(0, 2);

    return { named, rest: Math.max(0, total - named.length) };
}
