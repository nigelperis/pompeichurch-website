import { Locale } from "~/enums/locale";
import type { PastoralCoreCommittee } from "~/models/parish-pastoral-council";

interface ImageFormat {
  ext: string;
  url: string;
  hash: string;
  mime: string;
  name: string;
  path: string | null;
  size: number;
  width: number;
  height: number;
  sizeInBytes: number;
}

export interface Media {
  url: string;
  width: number;
  height: number;
  formats?: { medium?: { url: string; width: number; height: number } };
}

export interface SubCommission {
  id: number;
  title: string;
  secretary: string;
}

export interface CommissionBlock {
  id: number;
  commissionTitle: string;
  convenorName: string;
  convenorSex: string;
  convenorImage: Media | null;
  subCommissions: SubCommission[];
}

interface ParishPastoralCommission {
  id: number;
  documentId: string;
  createdAt: string;
  updatedAt: string;
  publishedAt: string;
  locale: Locale;
  pastoralCommissionsTitle: string;
  totalCommissions: number;
  coordinatorName: PastoralCoreCommittee | null;
  commissions: CommissionBlock[];
}

interface ParishPastoralCommissionData {
  data: ParishPastoralCommission[];
  meta: {};
}

export type { ParishPastoralCommission, ParishPastoralCommissionData };
