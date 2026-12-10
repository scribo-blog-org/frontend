// The admin panel UI is English: every date/number is formatted with the
// interface locale explicitly, never the browser default.
export const UI_LOCALE = 'en';

const numberFormat = new Intl.NumberFormat(UI_LOCALE);
const dateTimeFormat = new Intl.DateTimeFormat(UI_LOCALE, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
});
const momentFormat = new Intl.DateTimeFormat(UI_LOCALE, {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
});
const clockFormat = new Intl.DateTimeFormat(UI_LOCALE, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
});

const validDate = (value: any) => {
    const date = value instanceof Date ? value : new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
};

export const formatNumber = (value: any) => numberFormat.format(value || 0);

/** "Dec 2, 2026, 14:05" */
export const formatDateTime = (value: any) => {
    const date = validDate(value);
    return date ? dateTimeFormat.format(date) : '';
};

/** "December 2, 2026 at 14:05:09" */
export const formatMoment = (value: any) => {
    const date = validDate(value);
    return date ? momentFormat.format(date) : '';
};

/** "14:05:09" */
export const formatClock = (value: any) => {
    const date = validDate(value);
    return date ? clockFormat.format(date) : '';
};

export const formatMs = (value: any) => {
    const ms = Number(value || 0);
    if (ms >= 1000) {
        return `${(ms / 1000).toFixed(1)} s`;
    }
    return `${Math.round(ms)} ms`;
};

export const formatPercent = (share: any) => {
    const percent = Number(share || 0) * 100;
    if (percent > 0 && percent < 1) {
        return '<1%';
    }
    return `${Math.round(percent)}%`;
};

export const formatDay = (iso: any) =>
    new Date(`${iso}T00:00:00Z`).toLocaleDateString(UI_LOCALE, {
        day: 'numeric',
        month: 'short',
        timeZone: 'UTC',
    });

export const formatHour = (iso: any) =>
    new Date(`${iso}:00:00Z`).toLocaleTimeString(UI_LOCALE, {
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
    });

export const routeLabel = (route: string) => route.replace(' /api', ' ');

export const formatDayRange = (from: any, to: any) => {
    const first = new Date(from);
    const last = new Date(new Date(to).getTime() - 1);
    const a = formatDay(first.toISOString().slice(0, 10));
    const b = formatDay(last.toISOString().slice(0, 10));
    return a === b ? a : `${a} — ${b}`;
};

export const toDayKey = (date: Date) => date.toISOString().slice(0, 10);

export const addDays = (key: string, days: number) => {
    const date = new Date(`${key}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + days);
    return toDayKey(date);
};

/**
 * "+15% to the previous 7 days". Small counts read better as a plain
 * difference ("+9 to …"), so `absolute` switches to it.
 */
export const deltaLabel = (
    current: any,
    previous: any,
    { against = 'period', absolute = false } = {},
) => {
    if (previous === null || previous === undefined) {
        return null;
    }

    const curr = Number(current || 0);
    const prev = Number(previous || 0);

    if (!prev && !curr) {
        return null;
    }

    if (!prev) {
        return { text: `Nothing in the previous ${against}`, tone: 'up' };
    }

    const abs = curr - prev;
    if (abs === 0) {
        return { text: `Same as the previous ${against}`, tone: 'flat' };
    }

    const sign = abs > 0 ? '+' : '−';
    const amount = absolute
        ? formatNumber(Math.abs(abs))
        : `${Math.round((Math.abs(abs) / prev) * 100)}%`;

    return {
        text: `${sign}${amount} to the previous ${against}`,
        tone: abs > 0 ? 'up' : 'down',
    };
};
