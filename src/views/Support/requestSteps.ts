export type RequestStep =
    | { kind: 'reply'; date: string; entry: any }
    | { kind: 'status'; date: string; entry: any };

/** Replies and status changes of a request in the order they happened. */
export const requestSteps = (item: any): RequestStep[] =>
    [
        ...(item.replies ?? []).map((entry: any) => ({
            kind: 'reply' as const,
            date: entry.created_date,
            entry,
        })),
        ...(item.status_changes ?? []).map((entry: any) => ({
            kind: 'status' as const,
            date: entry.created_date,
            entry,
        })),
    ].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
