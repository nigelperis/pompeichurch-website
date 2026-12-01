const notificationContentTypes = new Set([
  "api::event.event",
  "api::obituary.obituary",
  "api::parishioners-achievement.parishioners-achievement",
  "api::pompeichem-falkem.pompeichem-falkem",
  "api::upcoming-event.upcoming-event",
]);

interface DocumentServiceContext {
  action: string;
  uid: string;
  params: {
    documentId?: string;
    locale?: string;
    status?: string;
  };
}

interface DocumentService {
  findOne(params: {
    documentId: string;
    locale?: string;
    status: "published";
  }): Promise<unknown>;
}

interface StrapiDocumentService {
  documents(uid: string): DocumentService;
  log: {
    error(message: string, error?: unknown): void;
  };
}

type SendFirstPublishNotification = (
  strapi: StrapiDocumentService,
  uid: string,
  documentId: string,
  locale?: string,
) => Promise<void>;

function isPublishOperation(context: DocumentServiceContext): boolean {
  return (
    context.action === "publish" ||
    (["create", "update"].includes(context.action) &&
      context.params.status === "published")
  );
}

function getPublishedDocuments(
  result: any,
  params: DocumentServiceContext["params"],
): Array<{ documentId: string; locale?: string }> {
  const entries =
    Array.isArray(result?.entries) && result.entries.length > 0
      ? result.entries
      : [result];

  const documents = new Map<string, { documentId: string; locale?: string }>();

  for (const entry of entries) {
    const documentId = entry?.documentId || result?.documentId;
    if (typeof documentId !== "string") continue;

    documents.set(documentId, {
      documentId,
      locale: entry?.locale || params.locale,
    });
  }

  return [...documents.values()];
}

export function createFirstPublishNotificationMiddleware(
  strapi: StrapiDocumentService,
  sendNotification: SendFirstPublishNotification,
) {
  return async (
    context: DocumentServiceContext,
    next: () => Promise<any>,
  ) => {
    if (
      !notificationContentTypes.has(context.uid) ||
      !isPublishOperation(context)
    ) {
      return next();
    }

    const documentId = context.params.documentId;
    const locale =
      context.params.locale && context.params.locale !== "*"
        ? context.params.locale
        : undefined;

    const wasPreviouslyPublished =
      documentId && context.action !== "create"
        ? Boolean(
            await strapi.documents(context.uid).findOne({
              documentId,
              ...(locale ? { locale } : {}),
              status: "published",
            }),
          )
        : false;

    const result = await next();

    if (wasPreviouslyPublished) return result;

    const publishedDocuments = getPublishedDocuments(result, context.params);

    for (const publishedDocument of publishedDocuments) {
      const publishedEntry = await strapi
        .documents(context.uid)
        .findOne({
          documentId: publishedDocument.documentId,
          ...(publishedDocument.locale &&
          publishedDocument.locale !== "*"
            ? { locale: publishedDocument.locale }
            : {}),
          status: "published",
        });

      if (!publishedEntry) continue;

      try {
        await sendNotification(
          strapi,
          context.uid,
          publishedDocument.documentId,
          publishedDocument.locale,
        );
      } catch (error) {
        strapi.log.error(
          `Failed to send first-publish notifications for ${context.uid} (${publishedDocument.documentId}).`,
          error,
        );
      }
    }

    return result;
  };
}
