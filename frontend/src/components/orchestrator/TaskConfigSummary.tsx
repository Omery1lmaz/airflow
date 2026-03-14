import React from 'react';

interface TaskConfigSummaryProps {
    script: string;
    parameters: Record<string, any>;
}

export function TaskConfigSummary({ script, parameters }: TaskConfigSummaryProps) {
    const summaryItems: { label: string; value: string }[] = [];

    // Base config
    if (parameters.timeout_seconds) {
        summaryItems.push({ label: 'Timeout', value: `${parameters.timeout_seconds}s` });
    }
    if (parameters.enabled === false) {
        summaryItems.push({ label: 'Status', value: 'Disabled' });
    }

    // Specific script config
    if (script === 'extract_contacts.py') {
        summaryItems.push({ label: 'Source', value: parameters.source_scope || 'all' });
        if (parameters.filter) summaryItems.push({ label: 'Filter', value: parameters.filter });
    } else if (script === 'transform_normalize_contacts.py') {
        const norms = [];
        if (parameters.normalize_names) norms.push('names');
        if (parameters.normalize_email_casing) norms.push('email casing');
        if (norms.length > 0) summaryItems.push({ label: 'Normalize', value: norms.join(' + ') });
    } else if (script === 'transform_score_contacts.py') {
        summaryItems.push({ label: 'Mode', value: parameters.scoring_mode || 'standard' });
    } else if (script === 'load_processed_contacts.py') {
        summaryItems.push({ label: 'Output', value: parameters.output_target_label || 'default' });
    } else if (script === 'notify_completion.py') {
        summaryItems.push({ label: 'Message', value: parameters.message_template ? 'Custom' : 'Default' });
    }

    if (summaryItems.length === 0) {
        return <div className="text-[11px] text-slate-400 italic">No specific configuration</div>;
    }

    return (
        <div className="flex flex-wrap gap-2 mt-2">
            {summaryItems.map((item, idx) => (
                <div key={idx} className="flex items-center text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded px-2 py-0.5 font-medium">
                    <span className="opacity-60 mr-1 uppercase tracking-wider">{item.label}:</span>
                    {item.value}
                </div>
            ))}
        </div>
    );
}
