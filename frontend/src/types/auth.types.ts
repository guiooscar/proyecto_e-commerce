export interface AuthUser {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  groups: string[];
  permissions: string[];
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterPayload {
  email: string;
  first_name?: string;
  last_name?: string;
  password: string;
}

export interface TokenPairResponse {
  access: string;
  refresh: string;
}

export interface RefreshTokenResponse {
  access: string;
}
