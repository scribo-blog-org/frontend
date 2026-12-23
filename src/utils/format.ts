function format_date_time(date: any) {
    date = new Date(date);

    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const year = date.getFullYear();

    return `${hours}:${minutes} - ${day}.${month}.${year}`;
}

function format_time(date: any) {
    date = new Date(date);

    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');

    return `${hours}:${minutes}`;
}

const MESSAGE_DATE_MONTHS = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
];

/** "March 2025", in UTC: the server and the browser show the same month. */
function format_month_year(date: any) {
    const value = new Date(date ?? NaN);

    if (Number.isNaN(value.getTime())) {
        return '';
    }

    return `${MESSAGE_DATE_MONTHS[value.getUTCMonth()]} ${value.getUTCFullYear()}`;
}

function startOfDay(date: any) {
    const value = new Date(date);
    value.setHours(0, 0, 0, 0);
    return value;
}

function format_list_date(date: any) {
    const value = new Date(date);
    const day = value.getDate().toString().padStart(2, '0');
    const month = (value.getMonth() + 1).toString().padStart(2, '0');
    const year = value.getFullYear();

    return `${day}.${month}.${year}`;
}

function format_message_date_label(date: any) {
    const target = startOfDay(date);
    const today = startOfDay(new Date());
    const diffDays = Math.round(
        (today.getTime() - target.getTime()) / (24 * 60 * 60 * 1000),
    );

    if (diffDays === 0) {
        return 'Today';
    }

    if (diffDays === 1) {
        return 'Yesterday';
    }

    const day = target.getDate();
    const month = MESSAGE_DATE_MONTHS[target.getMonth()];
    const year = target.getFullYear();

    if (year === today.getFullYear()) {
        return `${month} ${day}`;
    }

    return `${month} ${day}, ${year}`;
}

function is_same_calendar_day(left: any, right: any) {
    const leftDate = new Date(left);
    const rightDate = new Date(right);

    return (
        leftDate.getFullYear() === rightDate.getFullYear() &&
        leftDate.getMonth() === rightDate.getMonth() &&
        leftDate.getDate() === rightDate.getDate()
    );
}

const format_back = (date_time: any) => {
    if (!date_time) return '';

    const now = new Date();
    const past = new Date(date_time);
    const diffInMs = now.getTime() - past.getTime();

    if (diffInMs < 0) return 'just now';

    const diffInSeconds = Math.floor(diffInMs / 1000);
    const diffInMinutes = Math.floor(diffInSeconds / 60);
    const diffInHours = Math.floor(diffInMinutes / 60);
    const diffInDays = Math.floor(diffInHours / 24);

    const ago = (number: number, one: string, many: string) =>
        `${number} ${number === 1 ? one : many} ago`;

    if (diffInSeconds < 60) {
        if (diffInSeconds <= 0) return 'just now';
        return ago(diffInSeconds, 'second', 'seconds');
    }

    if (diffInMinutes < 60) {
        return ago(diffInMinutes, 'minute', 'minutes');
    }

    if (diffInHours < 24) {
        return ago(diffInHours, 'hour', 'hours');
    }

    if (diffInDays < 30) {
        return ago(diffInDays, 'day', 'days');
    }

    const diffInMonths = Math.floor(diffInDays / 30);
    if (diffInMonths < 12) {
        return ago(diffInMonths, 'month', 'months');
    }

    const diffInYears = Math.floor(diffInDays / 365);
    return ago(diffInYears, 'year', 'years');
};

const pluralize = (count: number, one: string, many: string) =>
    count === 1 ? one : many;

/** Compact count: 1,204 / 12.4K / 3.1M. */
const formatCount = (value: number) => {
    const n = Number(value) || 0;

    if (n < 10_000) {
        return n.toLocaleString('en-US');
    }

    if (n < 1_000_000) {
        return `${(n / 1000).toFixed(n < 100_000 ? 1 : 0).replace(/\.0$/, '')}K`;
    }

    return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
};

/** Short relative time for dense lists: "now", "12 min", "2 h", "Mon", "Dec 4". */
const format_short_ago = (date_time: any) => {
    if (!date_time) return '';

    const past = new Date(date_time);
    const diffMs = Date.now() - past.getTime();
    const minutes = Math.floor(diffMs / 60_000);

    if (minutes < 1) return 'now';
    if (minutes < 60) return `${minutes} min`;

    const hours = Math.floor(minutes / 60);

    if (hours < 24) return `${hours} h`;

    const days = Math.floor(hours / 24);

    if (days < 7) {
        return past.toLocaleDateString('en-US', { weekday: 'short' });
    }

    return past.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        ...(past.getFullYear() === new Date().getFullYear()
            ? {}
            : { year: 'numeric' }),
    });
};

export {
    pluralize,
    formatCount,
    format_short_ago,
    format_date_time,
    format_time,
    format_list_date,
    format_month_year,
    format_message_date_label,
    is_same_calendar_day,
    format_back,
};
