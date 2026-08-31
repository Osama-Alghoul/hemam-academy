//POST /api/v1/auth/login
export type LoginUserResponse = {
  success: true;
  message: string;
  data: {
    token_type: string;
    access_token: string;
    user: {
      id: number;
      name: string;
      email: string;
      phone: string;
      avatar: string;
      is_active: boolean;
      roles: ["super_admin"];
      permissions: [
        "system.admin",
        "users.manage",
        "users.view",
        "students.manage",
        "courses.manage",
        "attendance.record",
        "grades.manage",
        "reports.view",
        "parent.children.view",
        "payments.manage",
        "support.tickets",
      ];
      created_at: string;
    };
  };
};

export type LoginUserRequest = {
  email: string;
  password: string;
};
