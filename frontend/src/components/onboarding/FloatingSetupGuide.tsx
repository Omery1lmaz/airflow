import React, { useState, useEffect } from 'react';
import { Users, FileSpreadsheet, BarChart, Rocket, PlayCircle, CheckCircle2, ChevronUp, ChevronDown, X } from 'lucide-react';

interface FloatingSetupGuideProps {
    user: any;
    selectedWorkspace: string | null;
    onNavigate: (view: 'orchestrator' | 'crm' | 'members' | 'subscription' | 'settings' | 'profile') => void;
}

export function FloatingSetupGuide({ user, selectedWorkspace, onNavigate }: FloatingSetupGuideProps) {
    const [completedSteps, setCompletedSteps] = useState<number[]>([]);
    const [isVisible, setIsVisible] = useState(true);
    const [isMinimized, setIsMinimized] = useState(false);

    const [isLoading, setIsLoading] = useState(false);

    // Derived state for the current workspace
    const currentMembership = user?.memberships?.find(
        (m: any) => String(m.workspace.id) === selectedWorkspace
    );

    useEffect(() => {
        if (!selectedWorkspace || !isVisible) return;

        const checkProgress = async () => {
            setIsLoading(true);
            try {
                // Assuming an Axios instance or similar is available globally or we can use fetch
                // the standard pattern in this codebase is to use the configured axios from api
                // We'll use fetch directly with token if needed, or import api.
                // Looking at standard imports, we need `import api from '../../api/axios';`
                const response = await fetch(`/api/workspaces/${selectedWorkspace}/progress/`, {
                    headers: {
                        'Authorization': `Bearer ${localStorage.getItem('token')}`,
                        'X-Workspace-Id': selectedWorkspace
                    }
                });

                if (response.ok) {
                    const data = await response.json();
                    setCompletedSteps(data.completed_steps || []);
                }
            } catch (error) {
                console.error("Failed to fetch setup progress:", error);
            } finally {
                setIsLoading(false);
            }
        };

        checkProgress();

        const handleUserInvited = () => {
            checkProgress();
        };
        window.addEventListener('app:user_invited', handleUserInvited);

        return () => {
            window.removeEventListener('app:user_invited', handleUserInvited);
        };
    }, [selectedWorkspace, isVisible]);

    const steps = [
        {
            title: 'Add team members',
            icon: <Users className="w-4 h-4 text-blue-500" />,
            action: 'Settings',
            onClick: () => onNavigate('members')
        },
        {
            title: 'Import CRM data',
            icon: <FileSpreadsheet className="w-4 h-4 text-green-500" />,
            action: 'CRM',
            onClick: () => onNavigate('crm')
        },
        {
            title: 'Review CRM scores',
            icon: <BarChart className="w-4 h-4 text-blue-500" />,
            action: 'CRM',
            onClick: () => onNavigate('crm')
        },
        {
            title: 'Load starter workflow',
            icon: <Rocket className="w-4 h-4 text-orange-500" />,
            action: 'Orchestrator',
            onClick: () => onNavigate('orchestrator')
        },
        {
            title: 'Run first workflow',
            icon: <PlayCircle className="w-4 h-4 text-red-500" />,
            action: 'Orchestrator',
            onClick: () => onNavigate('orchestrator')
        }
    ];

    const progressPercent = Math.round((completedSteps.length / steps.length) * 100);

    if (!isVisible) return null;
    if (!selectedWorkspace) return null;

    if (isMinimized) {
        return (
            <div className="fixed bottom-6 right-6 z-50">
                <button
                    onClick={() => setIsMinimized(false)}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl rounded-full pl-2 pr-4 py-2 flex items-center gap-3 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors group focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                    <div className="h-10 w-10 rounded-full bg-blue-50 dark:bg-blue-900/40 flex items-center justify-center shrink-0">
                        <Rocket className="w-5 h-5 text-blue-600 dark:text-blue-400 group-hover:animate-pulse" />
                    </div>
                    <div className="flex flex-col items-start pr-2 border-r border-slate-200 dark:border-slate-700">
                        <span className="text-sm font-bold text-slate-800 dark:text-slate-200 leading-tight">Setup Guide</span>
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{progressPercent}% Completed</span>
                    </div>
                    <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
            </div>
        );
    }

    return (
        <div className="fixed bottom-6 right-6 z-50 w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl rounded-2xl overflow-hidden animate-in slide-in-from-bottom-5 fade-in duration-300">
            <div className="bg-slate-50 dark:bg-slate-800/50 p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">Setup Guide</h3>
                    <p className="text-xs font-medium text-blue-600 dark:text-blue-400 mt-0.5">{progressPercent}% Completed</p>
                </div>
                <div className="flex items-center gap-1">
                    <button
                        onClick={() => setIsMinimized(true)}
                        className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors focus:outline-none"
                        title="Minimize"
                    >
                        <ChevronDown className="w-4 h-4" />
                    </button>
                    <button
                        onClick={() => setIsVisible(false)}
                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-colors focus:outline-none"
                        title="Close"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>
            </div>

            <div className="p-4 bg-white dark:bg-slate-900">
                <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-1.5 mb-5 overflow-hidden">
                    <div
                        className="bg-blue-600 h-1.5 rounded-full transition-all duration-500"
                        style={{ width: `${progressPercent}%` }}
                    ></div>
                </div>

                <div className="space-y-2.5">
                    {steps.map((step, index) => {
                        const isComplete = completedSteps.includes(index);
                        return (
                            <div
                                key={index}
                                className={`group flex items-center p-2.5 rounded-xl cursor-pointer transition-colors ${isComplete
                                    ? 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                                    : 'bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 shadow-sm hover:border-blue-300 dark:hover:border-blue-700'
                                    }`}
                                onClick={() => {
                                    if (!isComplete) step.onClick();
                                }}
                            >
                                <div
                                    className="mr-3 flex-shrink-0"
                                >
                                    {isComplete ? (
                                        <CheckCircle2 className="w-5 h-5 text-blue-500" />
                                    ) : (
                                        <div className="w-5 h-5 rounded-full border border-slate-300 dark:border-slate-600 group-hover:border-blue-400 transition-colors" />
                                    )}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <h4 className={`text-sm font-medium truncate tracking-tight ${isComplete ? 'text-slate-400 line-through' : 'text-slate-700 dark:text-slate-300'}`}>
                                        {step.title}
                                    </h4>
                                </div>
                            </div>
                        );
                    })}
                </div>
                {progressPercent === 100 && (
                    <button
                        onClick={() => setIsVisible(false)}
                        className="w-full mt-5 text-sm font-semibold text-white bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 py-2.5 rounded-xl transition-colors focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-2 dark:focus:ring-offset-slate-900"
                    >
                        Dismiss Guide
                    </button>
                )}
            </div>
        </div>
    );
}
