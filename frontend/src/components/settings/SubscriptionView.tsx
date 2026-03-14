import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { CreditCard, Check, AlertTriangle, Zap, Shield, Crown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/components/ui/ToastProvider';

const API_BASE = 'http://localhost:8000/api';

const PLANS = [
    {
        key: 'free',
        name: 'Free',
        price: '$0',
        period: '/mo',
        icon: Zap,
        features: ['1 Workspace', '100 Workflow Runs/mo', 'Community Support'],
        color: 'slate'
    },
    {
        key: 'pro',
        name: 'Pro',
        price: '$29',
        period: '/mo',
        icon: Shield,
        features: ['5 Workspaces', 'Unlimited Runs', 'Priority Support', 'Advanced RBAC'],
        color: 'indigo',
        popular: true
    },
    {
        key: 'enterprise',
        name: 'Enterprise',
        price: '$99',
        period: '/mo',
        icon: Crown,
        features: ['Unlimited Workspaces', 'Unlimited Runs', 'Dedicated Support', 'SSO & Audit Logs', 'Custom Integrations'],
        color: 'purple'
    }
];

interface SubscriptionViewProps {
    selectedWorkspace: string | null;
}

export function SubscriptionView({ selectedWorkspace }: SubscriptionViewProps) {
    const toast = useToast();
    const [subscription, setSubscription] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [selectedPlan, setSelectedPlan] = useState<string | null>(null);
    const [showPaymentForm, setShowPaymentForm] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    // Payment form state
    const [cardName, setCardName] = useState('');
    const [cardNumber, setCardNumber] = useState('');
    const [expiry, setExpiry] = useState('');
    const [cvc, setCvc] = useState('');

    const fetchSubscription = async () => {
        try {
            const res = await axios.get(`${API_BASE}/subscription/`);
            setSubscription(res.data);
        } catch {
            // Subscription not found, that's fine
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchSubscription();

        // Check for pre-selected plan from signup flow
        const params = new URLSearchParams(window.location.search);
        const plan = params.get('plan');
        if (plan === 'pro') {
            setSelectedPlan('pro');
            setShowPaymentForm(true);
        }
    }, [selectedWorkspace]);

    const handleUpgrade = (planKey: string) => {
        setSelectedPlan(planKey);
        setShowPaymentForm(true);
    };

    const handleSubmitPayment = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!cardName.trim() || !cardNumber.trim() || !expiry.trim() || !cvc.trim()) {
            toast.error('Please fill in all payment fields.');
            return;
        }
        setSubmitting(true);
        try {
            await axios.post(`${API_BASE}/subscription/`, {
                card_number: cardNumber,
                plan: selectedPlan,
            });
            toast.success('Subscription activated successfully!');
            setShowPaymentForm(false);
            setCardName('');
            setCardNumber('');
            setExpiry('');
            setCvc('');
            
            // Clean up URL
            window.history.replaceState({}, '', window.location.pathname);
            
            await fetchSubscription();
        } catch (err: any) {
            toast.error(err.response?.data?.error || 'Payment failed. Please try again.');
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center py-24 space-y-4">
                <div className="h-10 w-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
                <div className="text-sm font-black text-slate-400 uppercase tracking-widest">Verifying Identity...</div>
            </div>
        );
    }

    const currentPlanKey = subscription?.plan || 'free';
    const isActive = subscription?.status === 'active';

    return (
        <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in duration-500">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-100 pb-8">
                <div>
                   <h2 className="text-3xl font-black tracking-tighter text-slate-900 uppercase">Subscription Model</h2>
                   <p className="text-slate-500 font-medium">Manage your governance tier and account limits.</p>
                </div>
                
                <div className="flex items-center gap-3 p-3 bg-white rounded-2xl border border-slate-200 shadow-sm transition-all hover:shadow-md">
                    <div className={`h-10 w-10 rounded-xl flex items-center justify-center bg-blue-50 text-blue-600`}>
                        <CreditCard size={20} />
                    </div>
                    <div>
                        <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Status</div>
                        <div className="flex items-center gap-2">
                           <span className="text-sm font-black text-slate-900 uppercase tracking-tight capitalize">{currentPlanKey}</span>
                           <Badge variant="outline" className={`text-[10px] h-5 border-0 ${isActive ? 'text-emerald-600 bg-emerald-50' : 'text-slate-400 bg-slate-50'}`}>
                                {isActive ? 'ACTIVE' : 'INACTIVE'}
                            </Badge>
                        </div>
                    </div>
                </div>
            </div>

            {/* Plan cards */}
            {!showPaymentForm && (
                <div className="grid grid-cols-3 gap-4">
                    {PLANS.map(plan => {
                        const Icon = plan.icon;
                        const isCurrent = currentPlanKey === plan.key && isActive;
                        return (
                            <Card key={plan.key} className={`relative overflow-hidden transition-all duration-200 ${plan.popular ? 'ring-2 ring-blue-500 shadow-lg' : 'border-slate-200'} ${isCurrent ? 'bg-blue-50/30' : ''}`}>
                                {plan.popular && (
                                    <div className="absolute top-0 right-0 bg-blue-600 text-white text-[9px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-bl-lg">
                                        Popular
                                    </div>
                                )}
                                <CardHeader className="pb-2 pt-5">
                                    <div className={`h-9 w-9 rounded-lg flex items-center justify-center mb-2 ${plan.color === 'indigo' ? 'bg-blue-100 text-blue-600' : plan.color === 'purple' ? 'bg-blue-100 text-blue-600' : 'bg-slate-100 text-slate-500'}`}>
                                        <Icon size={18} />
                                    </div>
                                    <CardTitle className="text-base">{plan.name}</CardTitle>
                                    <div className="flex items-baseline gap-0.5">
                                        <span className="text-2xl font-extrabold text-slate-900 dark:text-slate-100">{plan.price}</span>
                                        <span className="text-xs text-slate-400">{plan.period}</span>
                                    </div>
                                </CardHeader>
                                <CardContent className="pt-0 space-y-3">
                                    <ul className="space-y-1.5">
                                        {plan.features.map(f => (
                                            <li key={f} className="flex items-center gap-2 text-xs text-slate-600">
                                                <Check size={12} className="text-emerald-500 shrink-0" /> {f}
                                            </li>
                                        ))}
                                    </ul>
                                    {isCurrent ? (
                                        <Button variant="outline" size="sm" className="w-full" disabled>
                                            <Check size={14} className="mr-1" /> Current Plan
                                        </Button>
                                    ) : (
                                        <Button
                                            variant={plan.popular ? 'default' : 'outline'}
                                            size="sm"
                                            className={`w-full ${plan.popular ? 'bg-blue-600 hover:bg-blue-700' : ''}`}
                                            onClick={() => handleUpgrade(plan.key)}
                                        >
                                            {plan.key === 'free' ? 'Downgrade' : 'Upgrade'}
                                        </Button>
                                    )}
                                </CardContent>
                            </Card>
                        );
                    })}
                </div>
            )}

            {/* Payment form */}
            {showPaymentForm && (
                <Card className="border-blue-200 shadow-lg">
                    <CardHeader className="pb-3">
                        <CardTitle className="text-base flex items-center gap-2">
                            <CreditCard size={18} className="text-blue-600" />
                            Payment Details
                            <Badge variant="outline" className="ml-auto capitalize text-[10px]">{selectedPlan} Plan</Badge>
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={handleSubmitPayment} className="space-y-4">
                            <div className="space-y-2">
                                <Label htmlFor="cardName" className="text-xs font-semibold text-slate-600">Cardholder Name</Label>
                                <Input id="cardName" placeholder="John Doe" value={cardName} onChange={e => setCardName(e.target.value)} className="h-10" />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="cardNumber" className="text-xs font-semibold text-slate-600">Card Number</Label>
                                <Input id="cardNumber" placeholder="4242 4242 4242 4242" value={cardNumber} onChange={e => setCardNumber(e.target.value)} className="h-10 font-mono" />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label htmlFor="expiry" className="text-xs font-semibold text-slate-600">Expiry</Label>
                                    <Input id="expiry" placeholder="MM/YY" value={expiry} onChange={e => setExpiry(e.target.value)} className="h-10" />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="cvc" className="text-xs font-semibold text-slate-600">CVC</Label>
                                    <Input id="cvc" placeholder="123" value={cvc} onChange={e => setCvc(e.target.value)} className="h-10" />
                                </div>
                            </div>

                            <div className="flex items-center gap-2 p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-700">
                                <AlertTriangle size={14} className="shrink-0" />
                                Demo mode — use card <span className="font-mono font-bold">4242 4242 4242 4242</span> to activate.
                            </div>

                            <div className="flex gap-2 pt-2">
                                <Button type="button" variant="outline" onClick={() => setShowPaymentForm(false)} className="flex-1">
                                    Cancel
                                </Button>
                                <Button type="submit" disabled={submitting} className="flex-1 bg-blue-600 hover:bg-blue-700">
                                    {submitting ? 'Processing...' : 'Activate Subscription'}
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            )}
        </div>
    );
}
