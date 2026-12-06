// Baba ba choto bhai er somman, management role ebong profit share mathai rekhe 'ManagingPartner' set kora holo
export type UserRole = 'Admin' | 'Investor' | 'Staff' | 'ManagingPartner';

export interface AuthUser {
  user_id: string;
  name: string;
  email: string;
  role: UserRole;
  token: string;
  assigned_projects: string[];
  profit_share_percent?: number; // future e profit share hisab korar jonno optional field
}

export interface LoginResponse {
  status: 'success' | 'error';
  message?: string;
  user?: AuthUser;
}