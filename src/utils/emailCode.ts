// Reads the answers of the email-code endpoints (sign-up and password
// reset share the same rules on the server).

import { useEffect, useState } from 'react';

export const RESEND_SECONDS = 60;

// `{ field: message }` from the server's error bag.
export const fieldMessages = (result: any): Record<string, string> =>
    Object.fromEntries(
        Object.entries(result?.errors?.body ?? {}).map(([field, obj]: any) => [
            field,
            obj?.message,
        ]),
    );

// Seconds until a new code may be sent, when the server said "too soon".
export const cooldownOf = (result: any): number | null => {
    const seconds = result?.errors?.body?.userEmail?.data?.retryAfter;
    return typeof seconds === 'number' && seconds > 0 ? seconds : null;
};

// Seconds the server set after sending a code.
export const sentCooldownOf = (result: any) =>
    typeof result?.data?.retryAfter === 'number'
        ? result.data.retryAfter
        : RESEND_SECONDS;

// The code is gone (expired or too many wrong tries): a new one is needed.
export const codeExpired = (result: any) =>
    Boolean(result?.errors?.body?.emailCode?.data?.expired);

// A limit with no field to point at (the per-IP or per-email throttle).
export const throttled = (result: any) =>
    result?.statusCode === 429 && cooldownOf(result) === null;

export const THROTTLED_MESSAGE =
    'Too many requests. Try again in a few minutes';

export const useCountdown = (initial: number) => {
    const [seconds, setSeconds] = useState(initial);
    useEffect(() => {
        if (seconds <= 0) {
            return;
        }
        const timer = setTimeout(() => setSeconds((s) => s - 1), 1000);
        return () => clearTimeout(timer);
    }, [seconds]);
    return [seconds, setSeconds] as const;
};

export const formatCountdown = (seconds: number) =>
    `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
