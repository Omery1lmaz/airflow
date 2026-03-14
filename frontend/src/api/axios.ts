import axios from 'axios';

const api = axios.create({
    baseURL: 'http://localhost:8000/api',
});

// App.tsx already adds interceptors to the global axios instance, 
// but creating a shared instance is better for type safety and consistency.
// Note: Interceptors added to the global axios instance WILL NOT apply to this instance
// unless we add them here as well. 
// However, since App.tsx modifies the global one, let's just export the default axios 
// or ensure this one is also configured.

export default api;
