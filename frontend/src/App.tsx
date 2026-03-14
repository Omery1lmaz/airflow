import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useToast } from './components/ui/ToastProvider';
import { Toaster } from './components/ui/sonner';
import { OrchestratorTab } from './components/orchestrator/OrchestratorTab';
import { CrmTab } from './components/crm/CrmTab';
import { AppShell } from './components/layout/AppShell';
import { ProfileView } from './components/settings/ProfileView';
import { SettingsView } from './components/settings/SettingsView';
import { MembersView } from './components/settings/MembersView';
import { SubscriptionView } from './components/settings/SubscriptionView';
import { WorkspaceCreateDialog } from './components/workspace/WorkspaceCreateDialog';
import { HealthResponse } from './hooks/useOrchestrator';
import { AuthLayout } from './components/auth/AuthLayout';
import { Login } from './components/auth/Login';
import { Register } from './components/auth/Register';

const API_BASE = 'http://localhost:8000/api';

export type ViewType =
    | 'workflows' | 'runs' | 'tasks'
    | 'contacts' | 'companies' | 'opportunities' | 'imports'
    | 'profile' | 'settings' | 'members' | 'subscription';

function App() {
    const toast = useToast();
    const [activeView, setActiveView] = useState<ViewType>('workflows');

    // Auth State
    const [token, setToken] = useState<string | null>(localStorage.getItem('token'));
    const [user, setUser] = useState<any>(null);
    const [authError, setAuthError] = useState('');
    const [selectedWorkspace, setSelectedWorkspace] = useState<string | null>(localStorage.getItem('workspaceId'));
    const [isWorkspaceDialogOpen, setIsWorkspaceDialogOpen] = useState(false);
    const [isRegistering, setIsRegistering] = useState(false);
    const [health, setHealth] = useState<HealthResponse | null>(null);

    // Axios interceptor for Token
    useEffect(() => {
        const id = axios.interceptors.request.use((config: any) => {
            if (token) {
                config.headers.Authorization = `Token ${token}`;
            }
            if (selectedWorkspace) {
                config.headers['X-Workspace-Id'] = selectedWorkspace;
            }
            return config;
        });

        const resId = axios.interceptors.response.use(
            (response) => response,
            (error) => {
                if (error.response?.status === 401) {
                    handleLogout();
                }
                return Promise.reject(error);
            }
        );

        return () => {
            axios.interceptors.request.eject(id);
            axios.interceptors.response.eject(resId);
        };
    }, [token, selectedWorkspace]);


    const validateOrSetWorkspace = (userData: any, currentSelected: string | null) => {
        if (!userData?.memberships?.length) return;
        const validIds = userData.memberships.map((m: any) => String(m.workspace.id));
        if (!currentSelected || !validIds.includes(currentSelected)) {
            const firstId = validIds[0];
            setSelectedWorkspace(firstId);
            localStorage.setItem('workspaceId', firstId);
        }
    };

    const handleLogin = async (credentials: any) => {
        setAuthError('');
        try {
            const res = await axios.post(`${API_BASE}/auth/login/`, credentials);
            setToken(res.data.token);
            localStorage.setItem('token', res.data.token);
            setUser(res.data.user);
            validateOrSetWorkspace(res.data.user, selectedWorkspace);
        } catch (err: any) {
            setAuthError(err.response?.data?.error || 'Login failed');
        }
    };

    const handleRegister = async (data: any) => {
        setAuthError('');
        try {
            const res = await axios.post(`${API_BASE}/auth/register/`, data);
            setToken(res.data.token);
            localStorage.setItem('token', res.data.token);
            setUser(res.data.user);
            validateOrSetWorkspace(res.data.user, selectedWorkspace);
            
            // If user signed up with a paid plan, take them to subscription
            if (data.plan === 'pro') {
                setActiveView('subscription');
            } else {
                setActiveView('workflows');
            }
        } catch (err: any) {
            setAuthError(err.response?.data?.error || 'Registration failed');
        }
    };

    const handleLogout = () => {
        setToken(null);
        setUser(null);
        setSelectedWorkspace(null);
        localStorage.removeItem('token');
        localStorage.removeItem('workspaceId');
    };

    const fetchMe = async () => {
        if (!token) return;
        try {
            const res = await axios.get(`${API_BASE}/me/`);
            setUser(res.data);
            validateOrSetWorkspace(res.data, localStorage.getItem('workspaceId'));
        } catch (err) {
            if (axios.isAxiosError(err) && err.response?.status === 401) {
                handleLogout();
            }
        }
    };

    useEffect(() => {
        if (token) {
            fetchMe();
        }
    }, [token]);

    const activeRole = React.useMemo(() => {
        if (!user || !selectedWorkspace) return null;
        if (user.is_superuser) return 'admin';
        const membership = user.memberships?.find((m: { workspace: { id: number }, role: string }) => String(m.workspace.id) === selectedWorkspace);
        return membership ? membership.role : null;
    }, [user, selectedWorkspace]);

    const fetchHealth = async () => {
        try {
            const hRes = await axios.get(`${API_BASE}/health/`);
            setHealth(hRes.data);
        } catch (error) {
            console.error('Error fetching health', error);
        }
    };

    useEffect(() => {
        if (!token) return;
        fetchHealth();
        const interval = setInterval(fetchHealth, 5000);
        return () => clearInterval(interval);
    }, [token]);

    // Handle hash change for Tab switching externally (since CRM detail uses Hash)
    useEffect(() => {
        const hash = window.location.hash;
        if (hash.startsWith('#/crm/contacts')) setActiveView('contacts');
        else if (hash.startsWith('#/crm/companies')) setActiveView('companies');
        else if (hash.startsWith('#/crm/opportunities')) setActiveView('opportunities');
        else if (hash.startsWith('#/crm/imports')) setActiveView('imports');
        else if (hash.startsWith('#/orchestrator/workflows')) setActiveView('workflows');
        else if (hash.startsWith('#/orchestrator/runs')) setActiveView('runs');
        else if (hash.startsWith('#/crm')) setActiveView('contacts'); // Fallback
        
        // Handle landing page redirects
        if (window.location.pathname === '/signup') {
            setIsRegistering(true);
        } else if (window.location.pathname === '/login') {
            setIsRegistering(false);
        }
    }, [isRegistering]);

    if (!token) {
        return (
            <AuthLayout>
                {isRegistering ? (
                    <Register
                        onRegister={handleRegister}
                        onNavigateLogin={() => {
                            setIsRegistering(false);
                            setAuthError('');
                        }}
                        error={authError}
                        isLoading={false}
                    />
                ) : (
                    <Login
                        onLogin={handleLogin}
                        onNavigateRegister={() => {
                            setIsRegistering(true);
                            setAuthError('');
                        }}
                        error={authError}
                        isLoading={false}
                    />
                )}
            </AuthLayout>
        );
    }

    return (
        <div className="w-full h-full">
            <AppShell
                activeView={activeView}
                onNavigate={setActiveView}
                user={user}
                selectedWorkspace={selectedWorkspace}
                activeRole={activeRole}
                onSelectWorkspace={(id) => {
                    setSelectedWorkspace(id);
                    localStorage.setItem('workspaceId', id);
                }}
                onOpenWorkspaceCreate={() => setIsWorkspaceDialogOpen(true)}
                onLogout={handleLogout}
                healthStatus={health?.status || 'unreachable'}
            >
                {(activeView === 'workflows' || activeView === 'runs' || activeView === 'tasks') && (
                    <OrchestratorTab
                        token={token}
                        selectedWorkspace={selectedWorkspace}
                        activeRole={activeRole}
                        subView={activeView}
                    />
                )}
                {(activeView === 'contacts' || activeView === 'companies' || activeView === 'opportunities' || activeView === 'imports') && (
                    <CrmTab
                        token={token}
                        selectedWorkspace={selectedWorkspace}
                        activeRole={activeRole}
                        subView={activeView}
                    />
                )}
                {activeView === 'profile' && <ProfileView user={user} activeRole={activeRole} selectedWorkspace={selectedWorkspace} />}
                {activeView === 'settings' && <SettingsView user={user} selectedWorkspace={selectedWorkspace} activeRole={activeRole} />}
                {activeView === 'members' && <MembersView activeRole={activeRole} />}
                {activeView === 'subscription' && <SubscriptionView selectedWorkspace={selectedWorkspace} />}
            </AppShell>

            <WorkspaceCreateDialog
                isOpen={isWorkspaceDialogOpen}
                onClose={() => setIsWorkspaceDialogOpen(false)}
                onSuccess={async (newId) => {
                    await fetchMe();
                    setSelectedWorkspace(newId);
                    localStorage.setItem('workspaceId', newId);
                }}
                token={token}
            />
            <Toaster position="bottom-right" />
        </div>
    );
}

export default App;
