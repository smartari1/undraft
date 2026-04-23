export type QuotaOk = { ok: true };
export type QuotaDenied = {
  ok: false;
  status: number;
  code: string;
  message: string;
  [extra: string]: unknown;
};
export type QuotaResult = QuotaOk | QuotaDenied;

export type CreateProjectContext = {
  userId: string;
  plan: string;
  currentProjectCount: number;
};

export type AddVersionContext = {
  projectId: string;
  ownerId: string;
  ownerPlan: string;
  currentVersionCount: number;
};

export type UploadBytesContext = {
  userId: string;
  ownerPlan: string;
  currentBytes: number;
  uploadBytes: number;
};

export type AiEditContext = {
  ownerId: string;
  ownerPlan: string;
  monthlyEditCount: number;
};

export interface QuotaChecker {
  canCreateProject(ctx: CreateProjectContext): Promise<QuotaResult>;
  canAddVersion(ctx: AddVersionContext): Promise<QuotaResult>;
  canUploadBytes(ctx: UploadBytesContext): Promise<QuotaResult>;
  canAiEdit(ctx: AiEditContext): Promise<QuotaResult>;
}

export const unlimitedQuotaChecker: QuotaChecker = {
  async canCreateProject() {
    return { ok: true };
  },
  async canAddVersion() {
    return { ok: true };
  },
  async canUploadBytes() {
    return { ok: true };
  },
  async canAiEdit() {
    return { ok: true };
  },
};
