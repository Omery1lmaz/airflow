import React, { useState, useRef, useEffect, ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

export interface DropdownOption {
    label: string;
    value: string;
    icon?: ReactNode;
    subtitle?: string;
}

interface ProfileSelectBoxProps {
    value: string;
    onValueChange: (val: string) => void;
    options: DropdownOption[];
    placeholder?: string;
    icon?: ReactNode;
    className?: string;
    buttonClassName?: string;
    menuClassName?: string;
    showCheckmark?: boolean;
}

export function ProfileSelectBox({
    value,
    onValueChange,
    options,
    placeholder = "Select...",
    icon,
    className = "",
    buttonClassName = "",
    menuClassName = "",
    showCheckmark = true
}: ProfileSelectBoxProps) {
    const [isOpen, setIsOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const selectedOption = options.find(opt => opt.value === value);

    return (
        <div className={`relative ${className}`} ref={containerRef}>
            <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                className={`flex items-center gap-2.5 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all text-sm font-medium text-slate-700 dark:text-slate-300 shadow-sm w-full outline-none focus:ring-2 focus:ring-blue-500/50 ${buttonClassName}`}
            >
                {icon && <div className="shrink-0">{icon}</div>}
                {!icon && selectedOption?.icon && <div className="shrink-0">{selectedOption.icon}</div>}

                <span className="flex-1 text-left truncate whitespace-nowrap">
                    {selectedOption ? selectedOption.label : placeholder}
                </span>

                <ChevronDown size={14} className={`text-slate-400 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''} shrink-0`} />
            </button>

            {isOpen && (
                <div className={`absolute left-0 top-full mt-2 w-full min-w-[200px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl z-[100] animate-in fade-in slide-in-from-top-2 duration-150 overflow-hidden ${menuClassName}`}>
                    <div className="p-1.5 max-h-[300px] overflow-y-auto">
                        {options.length === 0 && (
                            <div className="px-3 py-4 text-center text-sm text-slate-500 font-medium">
                                No options available
                            </div>
                        )}
                        {options.map((option) => {
                            const isActive = option.value === value;
                            return (
                                <button
                                    key={option.value}
                                    type="button"
                                    onClick={() => {
                                        onValueChange(option.value);
                                        setIsOpen(false);
                                    }}
                                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors group ${isActive ? 'bg-blue-50 dark:bg-blue-900/20' : 'hover:bg-slate-50 dark:hover:bg-slate-800'}`}
                                >
                                    {option.icon && (
                                        <div className={`flex items-center justify-center shrink-0 transition-colors ${isActive ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400 group-hover:text-blue-500'}`}>
                                            {option.icon}
                                        </div>
                                    )}
                                    <div className="flex-1 text-left min-w-0">
                                        <div className={`text-sm font-semibold truncate ${isActive ? 'text-blue-700 dark:text-blue-300' : 'text-slate-700 dark:text-slate-300'}`}>
                                            {option.label}
                                        </div>
                                        {option.subtitle && (
                                            <div className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold truncate">
                                                {option.subtitle}
                                            </div>
                                        )}
                                    </div>
                                    {showCheckmark && isActive && (
                                        <div className="h-2 w-2 rounded-full bg-blue-500 shrink-0 shadow-sm" />
                                    )}
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}
