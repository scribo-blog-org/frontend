'use client';

import './OtpInput.scss';

import { useRef } from 'react';
import InputField from '../InputField';

const OtpInput = ({
    length = 6,
    value,
    onChange,
    error,
    onFocus,
    disabled = false,
}: any) => {
    const inputsRef = useRef<any[]>([]);

    const handleChange = (e: any, index: any) => {
        const digits = e.target.value.replace(/\D/g, '');

        if (!digits) {
            const newValue = [...value];
            newValue[index] = '';
            onChange(newValue);
            return;
        }

        const newValue = [...value];

        digits
            .slice(0, length - index)
            .split('')
            .forEach((digit: any, i: any) => {
                newValue[index + i] = digit;
            });

        onChange(newValue);

        const nextIndex = Math.min(index + digits.length, length - 1);
        inputsRef.current[nextIndex]?.focus();
    };

    const handleKeyDown = (e: any, index: any) => {
        switch (e.key) {
            case 'Backspace': {
                e.preventDefault();

                const newValue = [...value];

                if (newValue[index]) {
                    newValue[index] = '';
                    onChange(newValue);
                } else if (index > 0) {
                    inputsRef.current[index - 1]?.focus();

                    newValue[index - 1] = '';
                    onChange(newValue);
                }

                break;
            }

            case 'Delete': {
                e.preventDefault();

                const newValue = [...value];
                newValue[index] = '';
                onChange(newValue);
                break;
            }

            case 'ArrowLeft':
                e.preventDefault();
                if (index > 0) {
                    inputsRef.current[index - 1]?.focus();
                }
                break;

            case 'ArrowRight':
                e.preventDefault();
                if (index < length - 1) {
                    inputsRef.current[index + 1]?.focus();
                }
                break;

            case 'Home':
                e.preventDefault();
                inputsRef.current[0]?.focus();
                break;

            case 'End':
                e.preventDefault();
                inputsRef.current[length - 1]?.focus();
                break;

            default:
                break;
        }
    };

    const handlePaste = (e: any) => {
        e.preventDefault();

        const pasted = e.clipboardData
            .getData('text')
            .replace(/\D/g, '')
            .slice(0, length);

        if (!pasted) return;

        const newValue = Array(length).fill('');

        pasted.split('').forEach((digit: any, index: any) => {
            newValue[index] = digit;
        });

        onChange(newValue);

        const last = Math.min(pasted.length - 1, length - 1);
        inputsRef.current[last]?.focus();
    };

    const groupEnd = length % 2 === 0 && length > 3 ? length / 2 - 1 : -1;

    return (
        <div className="otp_input" role="group" aria-label="Code">
            {value.map((digit: any, index: any) => (
                <InputField
                    key={index}
                    wrapperClassName={
                        index === groupEnd ? 'otp_input_group_end' : ''
                    }
                    aria-label={`Digit ${index + 1}`}
                    ref={(el: any) => (inputsRef.current[index] = el)}
                    className="otp_input"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={length}
                    value={digit}
                    error={error}
                    disabled={disabled}
                    placeholder=""
                    onFocus={(e: any) => {
                        e.target.select();
                        onFocus?.(e);
                    }}
                    onPaste={handlePaste}
                    onChange={(e: any) => handleChange(e, index)}
                    onKeyDown={(e: any) => handleKeyDown(e, index)}
                />
            ))}
        </div>
    );
};

export default OtpInput;
