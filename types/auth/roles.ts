// GET /api/v1/roles
export type RolesResponse = {
  success: true;
  message: string;
  data: {
    id: 0;
    name: string;
    label: string;
    guard_name: string;
    permissions: {
      id: 0;
      name: string;
      label: string;
      guard_name: string;
      created_at: string;
    }[];
    created_at: string;
  }[];
  meta: string;
};
