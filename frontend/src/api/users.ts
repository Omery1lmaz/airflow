import axios from 'axios';

const API_BASE = 'http://localhost:8000/api';

export interface UserDetail {
    id: number;
    email: string;
    first_name: string;
    last_name: string;
}

export interface WorkspaceUser {
    id: number;
    user: UserDetail;
    role: 'viewer' | 'operator' | 'admin';
    is_active: boolean;
}

export interface CreateUserPayload {
    email: string;
    first_name?: string;
    last_name?: string;
    role: 'viewer' | 'operator' | 'admin';
}

export const usersApi = {
    async fetchUsers(): Promise<WorkspaceUser[]> {
        const res = await axios.get(`${API_BASE}/users/`);
        return res.data.results;
    },

    async createUser(payload: CreateUserPayload): Promise<{ message: string, user: UserDetail, role: string, is_active: boolean, token: string }> {
        const res = await axios.post(`${API_BASE}/users/`, payload);
        return res.data;
    },

    async changeRole(userId: number, role: 'viewer' | 'operator' | 'admin', isActive: boolean): Promise<{ id: number, role: string, is_active: boolean }> {
        const res = await axios.patch(`${API_BASE}/users/${userId}/membership/`, { role, is_active: isActive });
        return res.data;
    },

    async deactivateUser(userId: number): Promise<{ status: string, is_active: boolean }> {
        const res = await axios.post(`${API_BASE}/users/${userId}/deactivate/`);
        return res.data;
    },

    async resetToken(userId: number): Promise<{ message: string, token: string }> {
        const res = await axios.post(`${API_BASE}/users/${userId}/reset_token/`);
        return res.data;
    }
};

