import type { ParishPriestsAndDeacons } from "~/models/parish-priest-and-deacon";
import { ClergyRole } from "~/enums/clergy-role";
import type { ExVicePresidentsAndSecretaries } from "~/models/ex-vice-president-and-secretary";
import type { ReligiousVocation } from "~/models/religious-vocation";
import type { ContactInfo } from "~/models/contact-info";
import type { ParishPastoralCommission } from "~/models/parish-pastoral-commission";
import type { ParishPastoralCouncilImage } from "~/models/parish-pastoral-council";
import type { PastoralCoreCommittee } from "~/models/parish-pastoral-council";
import { getCollection } from "astro:content";
import { Locale } from "~/enums/locale";
import type { Association } from "~/models/association";
import type { WardDetails } from "~/models/ward-details";
import type { CarouselItem } from "~/models/landing-page-carousel";
import type { ParishPriestMessage } from "~/models/parish-priest-message";
import type { ParishFinanceCommittee } from "~/models/parish-finance-committee";

function metadata(documentId: string, id: number, updatedAt?: string) {
  const date = updatedAt ?? "";
  return {
    documentId,
    id,
    updatedAt: date,
    createdAt: date,
    publishedAt: date,
  };
}
export async function pagesAssociations(
  locale = Locale.EN,
): Promise<Association[]> {
  const kok = locale === Locale.KOK;
  return (await getCollection("associations"))
    .sort(
      (a, b) => a.data.position - b.data.position || a.id.localeCompare(b.id),
    )
    .map(({ id, data: d }, i) => ({
      ...metadata(id, i + 1, kok ? (d.updatedAtKok ?? d.updatedAt) : d.updatedAt),
      slug: id,
      name: kok ? d.nameKok : d.nameEn,
      shortDescription: (kok ? d.summaryKok : d.summaryEn) ?? null,
      markdown: (kok ? d.aboutKok : d.aboutEn) ?? undefined,
      officeBearers: (kok ? d.officersKok : d.officersEn) ?? [],
      socialLinks: d.socialLinks ?? [],
      groupImage: d.groupImage,
      logo: d.logo,
    }));
}
export async function pagesWards(locale: Locale): Promise<WardDetails[]> {
  const kok = locale === Locale.KOK;
  return (await getCollection("wards")).map(({ id, data: d }, i) => ({
    ...metadata(id, i + 1, d.updatedAt),
    locale,
    wardName: d.wardName,
    wardLeaderSex: d.wardLeaderSex ?? null,
    familyCount: d.familyCount,
    wardLeaderImage: d.wardLeaderImage ?? null,
    wardLeader: (kok ? d.wardLeaderKok : d.wardLeaderEn) ?? null,
    wardRepresentative1:
      (kok ? d.wardRepresentative1Kok : d.wardRepresentative1En) ?? null,
    wardRepresentative2:
      (kok ? d.wardRepresentative2Kok : d.wardRepresentative2En) ?? null,
  }));
}
export async function pagesSlides(): Promise<CarouselItem[]> {
  return (await getCollection("carousel"))
    .sort(
      (a, b) => a.data.position - b.data.position || a.id.localeCompare(b.id),
    )
    .map(({ id, data: d }, i) => ({
      ...metadata(id, i + 1, d.updatedAt),
      carouselImage: [{ ...d.image, name: d.title, alternativeText: d.title }],
    }));
}
export async function pagesParishPriestMessage(
  locale: Locale,
): Promise<ParishPriestMessage | null> {
  const entry = (await getCollection("parishPriestMessage")).find(
    ({ id }) => id === "current",
  );
  if (!entry) return null;
  const d = entry.data;
  const kok = locale === Locale.KOK;
  const image = d.parishPriestImage;
  return {
    ...metadata(entry.id, 1),
    locale,
    parishPriestName:
      (kok ? d.parishPriestNameKok : d.parishPriestNameEn) || null,
    message: (kok ? d.messageKok : d.messageEn) || null,
    parishPriestImage: image
      ? {
          url: image.url,
          width: image.width ?? 300,
          height: image.height ?? 300,
        }
      : null,
  };
}

export async function pagesFinanceCommittee(
  locale: Locale,
): Promise<ParishFinanceCommittee[]> {
  const kok = locale === Locale.KOK;
  return (await getCollection("financeCommittee"))
    .sort((a, b) => a.data.sNo - b.data.sNo || a.id.localeCompare(b.id))
    .map(({ id, data: d }, i) => ({
      ...metadata(id, i + 1, d.updatedAt),
      locale,
      sNo: d.sNo,
      name: (kok ? d.nameKok : d.nameEn) ?? "",
      position: (kok ? d.positionKok : d.positionEn) ?? "",
      image: d.image
        ? {
            url: d.image.url,
            width: d.image.width ?? 300,
            height: d.image.height ?? 300,
          }
        : null,
    }));
}
export async function pagesPastoralCoreCommittee(
  locale: Locale,
): Promise<PastoralCoreCommittee[]> {
  const kok = locale === Locale.KOK;
  return (await getCollection("pastoralCoreCommittee"))
    .sort((a, b) => a.data.sNo - b.data.sNo || a.id.localeCompare(b.id))
    .map(({ id, data: d }, i) => ({
      ...metadata(id, i + 1, d.updatedAt),
      locale,
      sNo: d.sNo,
      name: (kok ? d.nameKok : d.nameEn) ?? "",
      position: (kok ? d.positionKok : d.positionEn) ?? "",
      image: d.image
        ? {
            url: d.image.url,
            width: d.image.width ?? 300,
            height: d.image.height ?? 300,
          }
        : null,
    }));
}
export async function pagesPastoralCouncil(locale: Locale) {
  return (await getCollection("pastoralCouncil")).map(({ id, data: d }, i) => ({
    ...metadata(id, i + 1, d.updatedAt),
    locale,
    sNo: d.sNo,
    name: (locale === Locale.KOK ? d.nameKok : d.nameEn) ?? "",
    association:
      (locale === Locale.KOK ? d.associationKok : d.associationEn) ?? "",
    position: (locale === Locale.KOK ? d.positionKok : d.positionEn) ?? "",
  }));
}

export async function pagesPastoralCouncilImage(): Promise<ParishPastoralCouncilImage | null> {
  const entry = (await getCollection("pastoralCouncilImage")).find(({ id }) => id === "current");
  if (!entry) return null;
  const image = entry.data.pastoralCouncilImage;
  return {
    ...metadata(entry.id, 1),
    pastoralCouncilImage: image ? { url: image.url, width: image.width ?? 600, height: image.height ?? 400 } : null,
  };
}

export async function pagesPastoralCommissions(locale: Locale): Promise<ParishPastoralCommission[]> {
  const kok = locale === Locale.KOK;
  const core = await pagesPastoralCoreCommittee(locale);
  return (await getCollection("pastoralCommissions")).map(({ id, data: d }, i) => ({
    ...metadata(id, i + 1, d.updatedAt),
    locale,
    pastoralCommissionsTitle: (kok ? d.pastoralCommissionsTitleKok : d.pastoralCommissionsTitleEn) ?? "",
    totalCommissions: d.totalCommissions,
    coordinatorName: core.find((member) => member.documentId === d.coordinatorName) ?? null,
    commissions: d.commissions.map((c, j) => ({
      id: j + 1,
      commissionTitle: (kok ? c.commissionTitleKok : c.commissionTitleEn) ?? "",
      convenorName: (kok ? c.convenorNameKok : c.convenorNameEn) ?? "",
      convenorSex: c.convenorSex ?? "",
      convenorImage: c.convenorImage ? { url: c.convenorImage.url, width: c.convenorImage.width ?? 300, height: c.convenorImage.height ?? 300 } : null,
      subCommissions: c.subCommissions.map((sub, k) => ({ id: k + 1, title: (kok ? sub.titleKok : sub.titleEn) ?? "", secretary: (kok ? sub.secretaryKok : sub.secretaryEn) ?? "" })),
    })),
  }));
}

export async function pagesContactInfo(locale: Locale): Promise<ContactInfo | null> {
  const entry = (await getCollection("contact")).find(({ id }) => id === "current");
  if (!entry) return null;
  const d = entry.data;
  return {
    ...metadata(entry.id, 1),
    locale,
    secretaryName: (locale === Locale.KOK ? d.secretaryNameKok : d.secretaryNameEn) ?? "",
    email: d.email ?? "",
    contactNumber: d.contactNumber ?? "",
  };
}

export async function pagesClergy(locale: Locale): Promise<ParishPriestsAndDeacons[]> {
  const kok = locale === Locale.KOK;
  return (await getCollection("clergy")).map(({ id, data: d }, i) => ({
    ...metadata(id, i + 1, d.updatedAt), locale, sNo: d.sNo,
    name: (kok ? d.nameKok : d.nameEn) ?? "",
    servicePeriod: (kok ? d.servicePeriodKok : d.servicePeriodEn) ?? "",
    role: d.role === "Deacon" ? ClergyRole.DEACON : ClergyRole.PARISH_PRIEST,
    image: d.image ? { url: d.image.url, width: d.image.width ?? 300, height: d.image.height ?? 300 } : undefined,
  }));
}

export async function pagesExOfficeBearers(): Promise<
  ExVicePresidentsAndSecretaries[]
> {
  // Entries added in Pages CMS have no createdAt and follow the imported ones.
  const order = (createdAt?: string | null) => createdAt || "9999";
  return (await getCollection("exOfficeBearers"))
    .sort(
      (a, b) =>
        order(a.data.createdAt).localeCompare(order(b.data.createdAt)) ||
        a.id.localeCompare(b.id),
    )
    .map(({ id, data: d }, i) => ({
      ...metadata(id, i + 1, d.updatedAt),
      nameEn: d.nameEn,
      nameKok: d.nameKok,
      role: d.role,
      terms: (d.terms ?? []).map((term) => ({
        ...term,
        endDate: term.endDate || null,
      })),
      image: d.image ?? null,
    }));
}

export async function pagesReligiousVocations(): Promise<ReligiousVocation[]> {
  return (await getCollection("religiousVocations"))
    .sort(
      (a, b) =>
        a.data.englishName.localeCompare(b.data.englishName) ||
        a.id.localeCompare(b.id),
    )
    .map(({ id, data: d }, i) => ({
      ...metadata(id, i + 1, d.updatedAt),
      englishName: d.englishName,
      konkaniName: d.konkaniName,
      role: d.role,
      ward: d.ward,
      englishCongregationName: d.englishCongregationName ?? null,
      konkaniCongregationName: d.konkaniCongregationName ?? null,
      englishParentsName: d.englishParentsName ?? null,
      konkaniParentsName: d.konkaniParentsName ?? null,
      dateOfBirth: d.dateOfBirth || null,
      dateOfDeath: d.dateOfDeath || null,
      image: d.image ?? null,
    }));
}
