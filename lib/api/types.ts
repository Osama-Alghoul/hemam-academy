export interface PaginationMeta {
  currentPage: number;
  lastPage: number;
  perPage: number;
  total: number;
  from: number;
  to: number;
}

export interface PaginationLinks {
  first: string | null;
  last: string | null;
  prev: string | null;
  next: string | null;
}

export interface PaginatedResult<T> {
  items: T[];
  meta: PaginationMeta;
  links: PaginationLinks;
}

export interface ActionResponse<T = undefined> {
  success: boolean;
  message?: string;
  errors?: Record<string, string[]>;
  data?: T;
}

export type ApiErrorBody =
  | { status: 422; message: string; errors: Record<string, string[]> }
  | { status: number; message: string };
