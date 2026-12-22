import request from './request'

export const login = (data) => request.post('/auth/login', data)
export const logout = (refreshToken) => request.post('/auth/logout', { refreshToken })
export const getMe = () => request.get('/auth/me')
export const updateProfile = (data) => request.put('/auth/profile', data)
