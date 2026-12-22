'use client';

import InputField from '../../components/Ui/InputField';
import SearchIcon from '../../assets/svg/search.svg';

type Props = {
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
    length?: number;
    inputMode?: 'text' | 'numeric';
};

/** Log filter field: text search, or a plain number with `inputMode`. */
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
        icon={inputMode === 'numeric' ? null : <SearchIcon />}
        value={value}
        placeholder={placeholder}
        onChange={(event: any) => onChange(event.target.value)}
        onClear={() => onChange('')}
        length={length}
    />
);

export default LogSearch;
