'use client';

import IconButton from '../../components/Ui/IconButton';
import InputField from '../../components/Ui/InputField';
import CrossIcon from '../../assets/svg/cross-icon.svg';

type Props = {
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
    length?: number;
    inputMode?: 'text' | 'numeric';
};

const LogSearch = ({
    value,
    onChange,
    placeholder,
    length = 100,
    inputMode,
}: Props) => (
    <InputField
        type="text"
        inputMode={inputMode}
        value={value}
        placeholder={placeholder}
        onChange={(event: any) => onChange(event.target.value)}
        length={length}
        end={
            value ? (
                <IconButton
                    size="sm"
                    label="Clear search"
                    onClick={() => onChange('')}
                >
                    <CrossIcon />
                </IconButton>
            ) : null
        }
    />
);

export default LogSearch;
