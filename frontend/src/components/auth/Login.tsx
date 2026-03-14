import React, { useState } from 'react';
import { Eye, EyeOff, Loader2, Zap, Layers } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';

interface LoginProps {
    onLogin: (credentials: any) => Promise<void>;
    onNavigateRegister: () => void;
    isLoading?: boolean;
    error?: string;
}

export function Login({ onLogin, onNavigateRegister, isLoading, error }: LoginProps) {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        await onLogin({ username, password });
    };

    return (
        <div className="w-full max-w-md mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <div className="space-y-3 text-center">
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-blue-200 shadow-xl mb-2">
                    <Layers size={24} fill="currentColor" />
                </div>
                <h1 className="text-4xl font-black tracking-tighter text-slate-900 uppercase">Welcome back</h1>
                <p className="text-slate-500 font-medium">
                    Access your deterministic workflows.
                </p>
            </div>

            {error && (
                <div className="bg-red-50 text-red-600 text-xs p-4 rounded-2xl font-bold border border-red-100 shadow-sm animate-in zoom-in-95 duration-200">
                    {error}
                </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
                <div className="space-y-2">
                    <Label htmlFor="username" className="text-[11px] font-black uppercase tracking-widest text-slate-500 ml-1">Email or Username</Label>
                    <Input
                        id="username"
                        type="text"
                        placeholder="name@example.com"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        required
                        disabled={isLoading}
                        className="h-12 rounded-xl border-slate-200 focus:ring-blue-500 focus:border-blue-500"
                    />
                </div>

                <div className="space-y-2">
                    <div className="flex items-center justify-between ml-1">
                        <Label htmlFor="password" className="text-[11px] font-black uppercase tracking-widest text-slate-500">Password</Label>
                        <a href="#" className="text-[11px] font-black text-blue-600 uppercase tracking-widest hover:underline" onClick={(e) => e.preventDefault()}>
                            Forgot?
                        </a>
                    </div>
                    <div className="relative">
                        <Input
                            id="password"
                            type={showPassword ? 'text' : 'password'}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                            disabled={isLoading}
                            className="pr-12 h-12 rounded-xl border-slate-200 focus:ring-blue-500 focus:border-blue-500"
                        />
                        <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                            aria-label={showPassword ? "Hide password" : "Show password"}
                        >
                            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                    </div>
                </div>

                <div className="flex items-center space-x-3 pt-1">
                    <Checkbox id="remember" className="rounded-md border-slate-300 data-[state=checked]:bg-blue-600 data-[state=checked]:border-blue-600" />
                    <Label htmlFor="remember" className="text-[12px] font-medium text-slate-600 cursor-pointer">
                        Maintain session persistence
                    </Label>
                </div>

                <Button type="submit" className="w-full h-14 rounded-2xl bg-blue-600 text-[14px] font-black uppercase tracking-widest shadow-blue-100 shadow-2xl hover:bg-blue-700 hover:scale-[1.01] active:scale-[0.98] transition-all mt-2" disabled={isLoading}>
                    {isLoading ? (
                        <><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Authenticating...</>
                    ) : (
                        'Sign In'
                    )}
                </Button>
            </form>

            <div className="text-center text-[13px] font-medium text-slate-500 pt-2">
                New to the platform?{' '}
                <button
                    onClick={onNavigateRegister}
                    className="font-black text-blue-600 uppercase tracking-tight hover:underline"
                >
                    Create Account
                </button>
            </div>
        </div>
    );
}
