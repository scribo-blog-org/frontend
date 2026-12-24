import { FIELD_LIMITS } from '../constants/fieldLimits';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const PASSWORD_MISMATCH = 'Passwords do not match';

export const isEmail = (value: string) => EMAIL.test(value.trim());

export const isPasswordLength = (value: string) =>
    value.length >= FIELD_LIMITS.password.min &&
    value.length <= FIELD_LIMITS.password.max;

/** Rules listed under a new password; `current` adds "not the old one". */
export const passwordRules = (value: string, current?: string) => [
    {
        text: `At least ${FIELD_LIMITS.password.min} characters`,
        met: isPasswordLength(value),
    },
    ...(current === undefined
        ? []
        : [
              {
                  text: 'Different from the current password',
                  met: Boolean(value && current) && value !== current,
              },
          ]),
];

/**
 * What the "repeat the password" field shows. A mismatch found on submit is
 * dropped as soon as the two passwords match, whichever of them was edited.
 */
export const repeatPasswordState = (
    password: string,
    repeat: string,
    error?: string | null,
) => {
    const matches = isPasswordLength(password) && password === repeat;
    const shownError = matches && error === PASSWORD_MISMATCH ? null : error;

    return {
        error: shownError || null,
        success: matches && !shownError ? 'Passwords match' : null,
    };
};
