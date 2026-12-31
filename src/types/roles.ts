export interface RoleMasterRecord {
  id: number;
  roleCode: string;
  roleName: string;
  description?: string;
  roleLogo?: string;
  isSystemRole?: boolean;
  isActive: boolean;
  displayOrder?: number;
  assignedEmployeeCount?: number;
  createdBy?: string;
  updatedBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface RoleOptionDTO {
  id: number;
  roleCode: string;
  roleName: string;
  roleLogo?: string;
  isSystemRole?: boolean;
  isActive?: boolean;
  description?: string;
  assignedEmployeeCount?: number;
}

export interface RoleMasterSummary {
  totalRoles: number;
  activeRoles: number;
  inactiveRoles: number;
  rolesWithLogo: number;
  systemProtectedRoles: number;
  totalAssignedEmployees: number;
}

export interface RoleMasterRequestPayload {
  roleCode?: string;
  roleName: string;
  description?: string;
  isActive?: boolean;
  displayOrder?: number;
}

export interface RoleMasterPageResponse {
  content: RoleMasterRecord[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}
