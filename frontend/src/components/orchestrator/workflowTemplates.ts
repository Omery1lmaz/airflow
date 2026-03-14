import { Workflow, TaskDefinition } from '../../hooks/useOrchestrator';

export const TEMPLATES: Partial<Workflow>[] = [
    {
        title: "CRM Contact Processing Pipeline",
        description: "Standard pipeline that extracts, normalizes, scores, and loads contacts to the summary dashboard.",
        source_type: "crm_contacts",
        source_config: { entity: "contacts" },
        schedule_type: "manual",
        is_paused: false,
        task_definitions: [
            {
                task_key: "extract",
                name: "Extract Contacts",
                description: "Reads contacts from CRM workspace",
                dependencies: [],
                parameters: { script: "extract_contacts.py", source_scope: "all" }
            } as TaskDefinition,
            {
                task_key: "normalize",
                name: "Normalize Contacts",
                description: "Cleans and normalizes email/names",
                dependencies: ["extract"],
                parameters: { script: "transform_normalize_contacts.py", normalize_names: true, normalize_email_casing: true }
            } as TaskDefinition,
            {
                task_key: "score",
                name: "Score Contacts",
                description: "Computes score-related fields",
                dependencies: ["extract"],
                parameters: { script: "transform_score_contacts.py", scoring_mode: "standard" }
            } as TaskDefinition,
            {
                task_key: "load",
                name: "Load Processed Contacts",
                description: "Writes a summarized result artifact",
                dependencies: ["normalize", "score"],
                parameters: { script: "load_processed_contacts.py", output_target_label: "processed_contacts" }
            } as TaskDefinition,
            {
                task_key: "notify",
                name: "Send Notification",
                description: "Sends completion notification",
                dependencies: ["load"],
                parameters: { script: "notify_completion.py", message_template: "Pipeline complete." }
            } as TaskDefinition,
        ]
    },
    {
        title: "Contact Cleanup Pipeline",
        description: "A lightweight pipeline just to extract, clean, and re-load contacts without scoring.",
        source_type: "crm_contacts",
        source_config: { entity: "contacts" },
        schedule_type: "cron",
        cron_expression: "0 0 * * *",
        is_paused: true,
        task_definitions: [
            {
                task_key: "extract",
                name: "Extract Contacts",
                description: "Reads contacts from CRM workspace",
                dependencies: [],
                parameters: { script: "extract_contacts.py", source_scope: "all" }
            } as TaskDefinition,
            {
                task_key: "normalize",
                name: "Normalize Contacts",
                description: "Cleans and normalizes email/names",
                dependencies: ["extract"],
                parameters: { script: "transform_normalize_contacts.py", normalize_names: true, normalize_email_casing: true }
            } as TaskDefinition,
            {
                task_key: "load",
                name: "Load Processed Contacts",
                description: "Writes a summarized result artifact",
                dependencies: ["normalize"],
                parameters: { script: "load_processed_contacts.py", output_target_label: "clean_contacts" }
            } as TaskDefinition,
        ]
    },
    {
        title: "Scoring Refresh Pipeline",
        description: "Extracts daily changes and recalculates interaction scores.",
        source_type: "crm_contacts",
        source_config: { entity: "contacts" },
        schedule_type: "manual",
        is_paused: false,
        task_definitions: [
            {
                task_key: "extract",
                name: "Extract Contacts",
                description: "Reads contacts from CRM workspace",
                dependencies: [],
                parameters: { script: "extract_contacts.py", source_scope: "recent" }
            } as TaskDefinition,
            {
                task_key: "score",
                name: "Score Contacts",
                description: "Computes score-related fields",
                dependencies: ["extract"],
                parameters: { script: "transform_score_contacts.py", scoring_mode: "aggressive" }
            } as TaskDefinition,
            {
                task_key: "notify",
                name: "Send Notification",
                description: "Sends completion notification",
                dependencies: ["score"],
                parameters: { script: "notify_completion.py", message_template: "Scoring refresh complete for recent contacts." }
            } as TaskDefinition,
        ]
    }
];
