import React, { useState, useEffect } from 'react';
import { Eye, EyeOff, Loader2, Zap, Shield, Crown, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';

interface RegisterProps {
    onRegister: (data: any) => Promise<void>;
    onNavigateLogin: () => void;
    isLoading?: boolean;
    error?: string;
}

const PLAN_META: Record<string, { icon: any, color: string, name: string }> = {
    free: { icon: Zap, color: 'text-slate-500 bg-slate-100', name: 'Free Plan' },
    pro: { icon: Shield, color: 'text-blue-600 bg-blue-100', name: 'Pro Plan' },
    enterprise: { icon: Crown, color: 'text-blue-600 bg-blue-100', name: 'Enterprise Plan' }
};

export function Register({ onRegister, onNavigateLogin, isLoading, error }: RegisterProps) {
    const [selectedPlan, setSelectedPlan] = useState<string | null>(null);

    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const plan = params.get('plan');
        if (plan && PLAN_META[plan.toLowerCase()]) {
            setSelectedPlan(plan.toLowerCase());
        } else {
            setSelectedPlan('free');
        }
    }, []);

    const [formData, setFormData] = useState({
        firstName: '',
        lastName: '',
        email: '',
        username: '',
        password: '',
        confirmPassword: '',
        workspaceName: ''
    });

    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [validationError, setValidationError] = useState('');
    const [termsAccepted, setTermsAccepted] = useState(false);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setFormData(prev => ({ ...prev, [e.target.id]: e.target.value }));
        if (validationError) setValidationError('');
    };

    const validateForm = () => {
        if (formData.password.length < 8) {
            setValidationError('Password must be at least 8 characters long');
            return false;
        }
        if (formData.password !== formData.confirmPassword) {
            setValidationError('Passwords do not match');
            return false;
        }
        if (!termsAccepted) {
            setValidationError('You must accept the terms of service');
            return false;
        }
        return true;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setValidationError('');

        if (!validateForm()) return;

        await onRegister({
            first_name: formData.firstName,
            last_name: formData.lastName,
            email: formData.email,
            username: formData.username,
            password: formData.password,
            workspace_name: formData.workspaceName,
            plan: selectedPlan
        });
    };

    const displayError = validationError || error;
    const planInfo = selectedPlan ? PLAN_META[selectedPlan] : null;

    return (
        <div className="w-full max-w-md mx-auto space-y-8 pb-12 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <div className="space-y-3 text-center">
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-blue-200 shadow-xl mb-2">
                    <Zap size={24} fill="currentColor" />
                </div>
                <h1 className="text-4xl font-black tracking-tighter text-slate-900 uppercase">Create your Account</h1>
                <p className="text-slate-500 font-medium">
                    Experience absolute operational clarity today.
                </p>
            </div>

            {planInfo && (
                <div className={`flex items-center gap-4 p-4 rounded-2xl border border-slate-200/60 bg-white shadow-sm transition-all duration-300`}>
                    <div className={`h-10 w-10 rounded-xl flex items-center justify-center ${planInfo.color}`}>
                        <planInfo.icon size={20} />
                    </div>
                    <div className="flex-1">
                        <div className="text-[10px] font-black uppercase tracking-widest text-slate-400">Selected Plan</div>
                        <div className="text-sm font-black text-slate-900 uppercase tracking-tight">{planInfo.name}</div>
                    </div>
                    <div className="h-6 w-6 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100">
                        <Check size={14} strokeWidth={3} />
                    </div>
                </div>
            )}

            {displayError && (
                <div className="bg-red-50 text-red-600 text-xs p-4 rounded-2xl font-bold border border-red-100 shadow-sm animate-in zoom-in-95 duration-200">
                    {displayError}
                </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <Label htmlFor="firstName" className="text-[11px] font-black uppercase tracking-widest text-slate-500 ml-1">First name</Label>
                        <Input id="firstName" value={formData.firstName} onChange={handleChange} required className="h-12 rounded-xl border-slate-200 focus:ring-blue-500 focus:border-blue-500" />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="lastName" className="text-[11px] font-black uppercase tracking-widest text-slate-500 ml-1">Last name</Label>
                        <Input id="lastName" value={formData.lastName} onChange={handleChange} required className="h-12 rounded-xl border-slate-200 focus:ring-blue-500 focus:border-blue-500" />
                    </div>
                </div>

                <div className="space-y-2">
                    <Label htmlFor="email" className="text-[11px] font-black uppercase tracking-widest text-slate-500 ml-1">Email Address</Label>
                    <Input id="email" type="email" placeholder="m@example.com" value={formData.email} onChange={handleChange} required className="h-12 rounded-xl border-slate-200 focus:ring-blue-500 focus:border-blue-500" />
                </div>

                <div className="space-y-2">
                    <Label htmlFor="username" className="text-[11px] font-black uppercase tracking-widest text-slate-500 ml-1">Username</Label>
                    <Input id="username" value={formData.username} onChange={handleChange} required className="h-12 rounded-xl border-slate-200 focus:ring-blue-500 focus:border-blue-500" />
                </div>

                <div className="space-y-2">
                    <Label htmlFor="password" className="text-[11px] font-black uppercase tracking-widest text-slate-500 ml-1">Password</Label>
                    <div className="relative">
                        <Input
                            id="password"
                            type={showPassword ? 'text' : 'password'}
                            value={formData.password}
                            onChange={handleChange}
                            required
                            className="pr-12 h-12 rounded-xl border-slate-200 focus:ring-blue-500 focus:border-blue-500"
                        />
                        <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                        >
                            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                    </div>
                </div>

                <div className="space-y-2">
                    <Label htmlFor="confirmPassword" className="text-[11px] font-black uppercase tracking-widest text-slate-500 ml-1">Confirm Password</Label>
                    <div className="relative">
                        <Input
                            id="confirmPassword"
                            type={showConfirmPassword ? 'text' : 'password'}
                            value={formData.confirmPassword}
                            onChange={handleChange}
                            required
                            className={`pr-12 h-12 rounded-xl border-slate-200 focus:ring-blue-500 focus:border-blue-500 ${formData.confirmPassword && formData.password !== formData.confirmPassword ? "border-red-300" : ""}`}
                        />
                        <button
                            type="button"
                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                            className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                        >
                            {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                    </div>
                </div>

                <div className="space-y-2">
                    <Label htmlFor="workspaceName" className="text-[11px] font-black uppercase tracking-widest text-slate-500 ml-1">Workspace Name <span className="text-[9px] lowercase font-medium opacity-60">(Optional)</span></Label>
                    <Input id="workspaceName" placeholder="My Team's Workspace" value={formData.workspaceName} onChange={handleChange} className="h-12 rounded-xl border-slate-200 focus:ring-blue-500 focus:border-blue-500" />
                </div>

                <div className="flex items-center space-x-3 pt-2">
                    <Checkbox
                        id="terms"
                        checked={termsAccepted}
                        onCheckedChange={(c) => setTermsAccepted(c as boolean)}
                        className="rounded-md border-slate-300 data-[state=checked]:bg-blue-600 data-[state=checked]:border-blue-600"
                    />
                    <Label htmlFor="terms" className="text-[12px] font-medium text-slate-600">
                        I agree to the <a href="#" className="text-blue-600 font-bold hover:underline">Terms of Service</a> and <a href="#" className="text-blue-600 font-bold hover:underline">Privacy Policy</a>
                    </Label>
                </div>

                <Button type="submit" className="w-full h-14 rounded-2xl bg-blue-600 text-[14px] font-black uppercase tracking-widest shadow-blue-100 shadow-2xl hover:bg-blue-700 hover:scale-[1.01] active:scale-[0.98] transition-all mt-4" disabled={isLoading}>
                    {isLoading ? (
                        <><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Initializing...</>
                    ) : (
                        'Create Account'
                    )}
                </Button>
            </form>

            <div className="text-center text-[13px] font-medium text-slate-500 pt-2">
                Already part of the network?{' '}
                <button
                    onClick={onNavigateLogin}
                    className="font-black text-blue-600 uppercase tracking-tight hover:underline"
                >
                    Sign In
                </button>
            </div>
        </div>
    );
}
