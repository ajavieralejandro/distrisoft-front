import { apiRequest } from '@/api/http';
import type {
  AccessProfileView,
  ActionsCatalogResponse,
  AppProfile,
  CloneProfilePayload,
  CreateProfilePayload,
  CreateUserPayload,
  DeleteUserResult,
  IssuedUserCredentials,
  ManagedUser,
  ManagedUserPage,
  SecurityAuditPage,
  UpdateProfilePayload,
  UpdateUserPayload,
} from '@/types';

export const accessControlService = {
  getActionsCatalog(baseRole?: AppProfile): Promise<ActionsCatalogResponse> {
    const query = baseRole ? `?baseRole=${encodeURIComponent(baseRole)}` : '';
    return apiRequest<ActionsCatalogResponse>(`/actions${query}`);
  },

  listProfiles(params?: {
    baseRole?: AppProfile;
    includeInactive?: boolean;
  }): Promise<AccessProfileView[]> {
    const qs = new URLSearchParams();
    if (params?.baseRole) qs.set('baseRole', params.baseRole);
    if (params?.includeInactive) qs.set('includeInactive', 'true');
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest<AccessProfileView[]>(`/profiles${suffix}`);
  },

  getProfile(id: string): Promise<AccessProfileView> {
    return apiRequest<AccessProfileView>(`/profiles/${encodeURIComponent(id)}`);
  },

  createProfile(payload: CreateProfilePayload): Promise<AccessProfileView> {
    return apiRequest<AccessProfileView>('/profiles', {
      method: 'POST',
      body: payload,
    });
  },

  updateProfile(id: string, payload: UpdateProfilePayload): Promise<AccessProfileView> {
    return apiRequest<AccessProfileView>(`/profiles/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: payload,
    });
  },

  cloneProfile(id: string, payload: CloneProfilePayload): Promise<AccessProfileView> {
    return apiRequest<AccessProfileView>(`/profiles/${encodeURIComponent(id)}/clone`, {
      method: 'POST',
      body: payload,
    });
  },

  deleteProfile(
    id: string,
  ): Promise<{ id: string; name: string; deleted: true; message: string }> {
    return apiRequest<{ id: string; name: string; deleted: true; message: string }>(
      `/profiles/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    );
  },

  listUsers(params?: {
    page?: number;
    size?: number;
    search?: string;
    profileId?: string;
    baseRole?: AppProfile;
    active?: boolean;
    includeArchived?: boolean;
  }): Promise<ManagedUserPage> {
    const qs = new URLSearchParams();
    if (params?.page !== undefined) qs.set('page', String(params.page));
    if (params?.size !== undefined) qs.set('size', String(params.size));
    if (params?.search?.trim()) qs.set('search', params.search.trim());
    if (params?.profileId) qs.set('profileId', params.profileId);
    if (params?.baseRole) qs.set('baseRole', params.baseRole);
    if (params?.active !== undefined) qs.set('active', String(params.active));
    if (params?.includeArchived) qs.set('includeArchived', 'true');
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest<ManagedUserPage>(`/users${suffix}`);
  },

  getUser(id: string): Promise<ManagedUser> {
    return apiRequest<ManagedUser>(`/users/${encodeURIComponent(id)}`);
  },

  createUser(
    payload: CreateUserPayload,
  ): Promise<{ user: ManagedUser; credentials: IssuedUserCredentials }> {
    return apiRequest<{ user: ManagedUser; credentials: IssuedUserCredentials }>('/users', {
      method: 'POST',
      body: payload,
    });
  },

  updateUser(id: string, payload: UpdateUserPayload): Promise<ManagedUser> {
    return apiRequest<ManagedUser>(`/users/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: payload,
    });
  },

  issueUserCredentials(
    id: string,
    payload: { email?: string; displayName?: string; password?: string } = {},
  ): Promise<IssuedUserCredentials> {
    return apiRequest<IssuedUserCredentials>(`/users/${encodeURIComponent(id)}/credentials`, {
      method: 'POST',
      body: payload,
    });
  },

  revokeUserSessions(id: string): Promise<{ userId: string; revokedCount: number }> {
    return apiRequest<{ userId: string; revokedCount: number }>(
      `/users/${encodeURIComponent(id)}/revoke-sessions`,
      { method: 'POST' },
    );
  },

  deleteUser(id: string): Promise<DeleteUserResult> {
    return apiRequest<DeleteUserResult>(`/users/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  listSecurityAudit(params?: {
    page?: number;
    size?: number;
    targetType?: string;
    targetId?: string;
  }): Promise<SecurityAuditPage> {
    const qs = new URLSearchParams();
    if (params?.page !== undefined) qs.set('page', String(params.page));
    if (params?.size !== undefined) qs.set('size', String(params.size));
    if (params?.targetType) qs.set('targetType', params.targetType);
    if (params?.targetId) qs.set('targetId', params.targetId);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest<SecurityAuditPage>(`/audit/security${suffix}`);
  },
};
