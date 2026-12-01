import assert from "node:assert/strict";
import test from "node:test";
import { createFirstPublishNotificationMiddleware } from "../src/services/first-publish-middleware.ts";

const uid = "api::event.event";

function setup(initiallyPublished = false) {
  const publishedDocuments = new Set(initiallyPublished ? ["document-1"] : []);
  const notifications = [];
  const errors = [];
  const strapi = {
    documents() {
      return {
        async findOne({ documentId, status }) {
          assert.equal(status, "published");
          return publishedDocuments.has(documentId)
            ? { documentId, publishedAt: "now" }
            : null;
        },
      };
    },
    log: {
      error(...args) {
        errors.push(args);
      },
    },
  };
  const middleware = createFirstPublishNotificationMiddleware(
    strapi,
    async (...args) => notifications.push(args),
  );

  return { middleware, notifications, errors, publishedDocuments };
}

test("sends once on first publish and skips later publishes and updates", async () => {
  const { middleware, notifications, publishedDocuments } = setup();
  const context = {
    action: "publish",
    uid,
    params: { documentId: "document-1" },
  };
  let published = false;

  const publish = () =>
    middleware(context, async () => {
      publishedDocuments.add("document-1");
      published = true;
      return {
        documentId: "document-1",
        entries: [{ documentId: "document-1" }],
      };
    });

  await publish();
  assert.equal(published, true);
  assert.equal(notifications.length, 1);

  await middleware(
    { action: "update", uid, params: { documentId: "document-1" } },
    async () => ({ documentId: "document-1" }),
  );
  await publish();
  assert.equal(notifications.length, 1);
});

test("sends on create with published status", async () => {
  const { middleware, notifications, publishedDocuments } = setup();

  await middleware(
    { action: "create", uid, params: { status: "published" } },
    async () => {
      publishedDocuments.add("document-1");
      return { documentId: "document-1", publishedAt: "now" };
    },
  );

  assert.equal(notifications.length, 1);
});

test("does not send when publishing fails", async () => {
  const { middleware, notifications } = setup();

  await assert.rejects(
    middleware(
      { action: "publish", uid, params: { documentId: "document-1" } },
      async () => {
        throw new Error("publish failed");
      },
    ),
    /publish failed/,
  );

  assert.equal(notifications.length, 0);
});

test("does not notify again when update publishes an existing document", async () => {
  const { middleware, notifications } = setup(true);

  await middleware(
    {
      action: "update",
      uid,
      params: { documentId: "document-1", status: "published" },
    },
    async () => ({ documentId: "document-1", publishedAt: "later" }),
  );

  assert.equal(notifications.length, 0);
});
