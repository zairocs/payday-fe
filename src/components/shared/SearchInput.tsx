import { Search } from 'lucide-react';
import { InputGroup } from '@/components/shared/InputGroup';

interface SearchInputProps {
  /** Read out by screen readers. The placeholder shows what can be searched. */
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}

/** Search above a list. Full width on phones, a fixed width beside the title or filters otherwise. */
export function SearchInput({ label, placeholder, value, onChange }: SearchInputProps) {
  return (
    <div className="w-full sm:w-64">
      <InputGroup
        type="search"
        icon={Search}
        aria-label={label}
        placeholder={placeholder}
        className="lg:h-10"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
