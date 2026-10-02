import * as React from "react"
import { Input } from "./input"

interface DatePickerProps {
  value?: Date;
  onChange?: (date: Date) => void;
  label?: string;
  disabled?: boolean;
}

const DatePicker = React.forwardRef<HTMLInputElement, DatePickerProps>(
  ({ value, onChange, label, disabled = false }, ref) => {
    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const date = new Date(e.target.value);
      onChange?.(date);
    };

    const dateString = value ? value.toISOString().split('T')[0] : '';

    return (
      <div className="w-full">
        {label && (
          <label className="text-sm font-medium block mb-2">
            {label}
          </label>
        )}
        <Input
          ref={ref}
          type="date"
          value={dateString}
          onChange={handleChange}
          disabled={disabled}
        />
      </div>
    )
  }
)
DatePicker.displayName = "DatePicker"

export { DatePicker }
