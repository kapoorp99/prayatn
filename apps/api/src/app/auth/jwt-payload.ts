export interface JwtPayload {
  sub: string;
  username: string;
  fullName: string;
  role: 'admin' | 'user';
}
